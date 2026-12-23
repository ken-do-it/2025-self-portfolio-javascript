alter table hiken_private.events add column missing_since timestamptz;
create or replace function public.hiken_sync(p_events jsonb, p_jobs jsonb, p_updated timestamptz, p_partial boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(1918123);
  if p_updated > now() + interval '1 minute' or p_updated < now() - interval '7 days' then
    raise exception 'Invalid snapshot age';
  end if;
  if exists(select 1 from hiken_private.sync_state where updated_at >= p_updated) then return false; end if;
  if jsonb_array_length(p_events) not between 1 and 30000 or jsonb_array_length(p_jobs) > 180000 then
    raise exception 'Invalid snapshot size';
  end if;
  if jsonb_array_length(p_events) < 0.7 * (select count(*) from hiken_private.events
      where missing_since is null and ends_on >= (now() at time zone 'Asia/Seoul')::date - 30) then
    raise exception 'Unexpected event count drop';
  end if;
  insert into hiken_private.events(event_key,payload,ends_on,synced_at)
    select x.event_key,x.payload,(x.payload->>'end')::date,p_updated
    from jsonb_to_recordset(p_events) x(event_key text,payload jsonb)
    on conflict(event_key) do update set payload=excluded.payload, ends_on=excluded.ends_on,synced_at=excluded.synced_at,missing_since=null;
  insert into hiken_private.event_translations(event_key,locale,field,source_hash,source_text,translated_text,priority)
    select x.event_key,x.locale,x.field,x.source_hash,x.source_text,x.translated_text,x.priority
    from jsonb_to_recordset(p_jobs) x(event_key text,locale text,field text,source_hash text,source_text text,translated_text text,priority integer)
    on conflict(event_key,locale,field) do update set source_hash=excluded.source_hash,source_text=excluded.source_text,
      translated_text=excluded.translated_text,lease=null,lease_until=null,retry_after='-infinity'
      where hiken_private.event_translations.source_hash is distinct from excluded.source_hash;
  -- Retain missing records and their translations for seven days, hidden from the feed.
  update hiken_private.events set missing_since=p_updated where synced_at < p_updated and missing_since is null;
  delete from hiken_private.events where missing_since <= p_updated - interval '7 days';
  delete from hiken_private.translation_budget where day < (now() at time zone 'UTC')::date - 30;
  insert into hiken_private.sync_state values(true,p_updated,p_partial)
    on conflict(singleton) do update set updated_at=excluded.updated_at,partial=excluded.partial;
  return true;
end $$;

create or replace function public.hiken_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('events',(select jsonb_agg(payload order by event_key) from hiken_private.events where missing_since is null),
    'updatedAt',updated_at,'partial',partial,'stale',false,
    'source','https://data.seoul.go.kr/dataList/OA-23041/S/1/datasetView.do') from hiken_private.sync_state;
$$;

create or replace function public.hiken_claim()
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  budget hiken_private.translation_budget%rowtype;
  job hiken_private.event_translations%rowtype;
  cached text;
begin
  perform pg_advisory_xact_lock(1918124);
  insert into hiken_private.translation_budget(day) values(today) on conflict do nothing;
  -- This lock makes quota reservations atomic across every worker and deployment.
  select * into budget from hiken_private.translation_budget where day=today for update;
  -- Reuse completed text before quota checks, including on an exhausted day.
  update hiken_private.event_translations t set translated_text=c.translated_text,lease=null,lease_until=null
    from (select distinct on(locale,source_hash) locale,source_hash,source_text,translated_text
      from hiken_private.event_translations where translated_text is not null
      order by locale,source_hash,event_key,field) c
    where t.translated_text is null and t.locale=c.locale and t.source_hash=c.source_hash
      and t.source_text=c.source_text and (t.lease_until is null or t.lease_until < now());
  if budget.exhausted then return null; end if;
  loop
    select t.* into job from hiken_private.event_translations t
      join hiken_private.events e using(event_key)
      where t.translated_text is null and t.retry_after <= now()
        and (t.lease_until is null or t.lease_until < now())
        and e.missing_since is null and e.ends_on >= (now() at time zone 'Asia/Seoul')::date
        and not exists(select 1 from hiken_private.event_translations busy
          where busy.locale=t.locale and busy.source_hash=t.source_hash
            and busy.translated_text is null and busy.lease_until >= now())
        and length(t.source_text) <= 4500-budget.characters
      order by t.priority,(select count(*) from hiken_private.event_translations repeated where repeated.locale=t.locale and repeated.source_hash=t.source_hash and repeated.translated_text is null) desc,e.ends_on,t.event_key,t.field,t.locale
      limit 1 for update of t skip locked;
    if not found then return null; end if;
    select translated_text into cached from hiken_private.event_translations
      where locale=job.locale and source_hash=job.source_hash and translated_text is not null limit 1;
    if cached is not null then
      update hiken_private.event_translations set translated_text=cached,lease=null,lease_until=null
        where event_key=job.event_key and locale=job.locale and field=job.field;
      continue;
    end if;
    job.lease := gen_random_uuid();
    update hiken_private.event_translations set lease=job.lease,lease_until=now()+interval '10 minutes'
      where event_key=job.event_key and locale=job.locale and field=job.field;
    update hiken_private.translation_budget set characters=characters+length(job.source_text) where day=today;
    return jsonb_build_object('event_key',job.event_key,'locale',job.locale,'field',job.field,
      'source_hash',job.source_hash,'source_text',job.source_text,'lease',job.lease,'day',today);
  end loop;
end $$;

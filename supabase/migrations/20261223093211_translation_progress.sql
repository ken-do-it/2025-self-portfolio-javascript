create table hiken_private.translation_runs(
 finished_at timestamptz primary key default clock_timestamp(),
 completed integer not null check(completed>=0), failed integer not null check(failed>=0), limited boolean not null
);
alter table hiken_private.translation_runs enable row level security;
revoke all on hiken_private.translation_runs from public,anon,authenticated;
grant select,insert,delete on hiken_private.translation_runs to service_role;
create function public.hiken_record_run(p_completed integer,p_failed integer,p_limited boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 insert into hiken_private.translation_runs(completed,failed,limited) values(p_completed,p_failed,p_limited);
 delete from hiken_private.translation_runs where finished_at < now()-interval '30 days';
 return true;
end $$;
revoke all on function public.hiken_record_run(integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.hiken_record_run(integer,integer,boolean) to service_role;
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
      order by case
        when e.payload->>'start' between to_char((now() at time zone 'Asia/Seoul')::date,'YYYY-MM-DD') and to_char((now() at time zone 'Asia/Seoul')::date+1,'YYYY-MM-DD') then 0
        when e.ends_on <= (now() at time zone 'Asia/Seoul')::date+1 then 0
        when e.payload->>'start' <= to_char(date_trunc('week',now() at time zone 'Asia/Seoul')::date+6,'YYYY-MM-DD')
          and e.ends_on >= date_trunc('week',now() at time zone 'Asia/Seoul')::date+5 then 1
        when e.ends_on <= (now() at time zone 'Asia/Seoul')::date+7 then 2
        else 3 end,t.priority,(select count(*) from hiken_private.event_translations repeated where repeated.locale=t.locale and repeated.source_hash=t.source_hash and repeated.translated_text is null) desc,e.ends_on,t.event_key,t.field,t.locale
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

create or replace function public.hiken_coverage()
returns jsonb language sql stable security invoker set search_path='' as $$
  with counts as (
    select locale,event_key,
      count(*) filter(where field='title' and source_text ~ '[가-힣]') as titles,
      count(*) filter(where field='title' and source_text ~ '[가-힣]' and translated_text is not null) as ready_titles,
      count(*) filter(where field<>'title' and source_text ~ '[가-힣]') as details,
      count(*) filter(where field<>'title' and source_text ~ '[가-힣]' and translated_text is not null) as ready_details
    from hiken_private.event_translations join hiken_private.events using(event_key)
    where missing_since is null and ends_on >= (now() at time zone 'Asia/Seoul')::date
    group by locale,event_key
  ), totals as (
    select locale,count(*) events,count(*) filter(where titles=ready_titles and details=ready_details) as complete,
      sum(titles) tt,sum(ready_titles) rt,sum(details) td,sum(ready_details) rd from counts group by locale
  )
  select jsonb_build_object('updatedAt',(select updated_at from hiken_private.sync_state),
    'lastRun',(select to_jsonb(r) from hiken_private.translation_runs r order by finished_at desc limit 1),
    'retrying',(select count(*) from hiken_private.event_translations t join hiken_private.events e using(event_key)
      where t.translated_text is null and retry_after>now() and e.missing_since is null and e.ends_on >= (now() at time zone 'Asia/Seoul')::date),
    'languages',jsonb_agg(jsonb_build_object('locale',locale,'events',events,'completeEvents',complete,
      'title',jsonb_build_object('done',rt,'total',tt),'details',jsonb_build_object('done',rd,'total',td)) order by locale)) from totals;
$$;

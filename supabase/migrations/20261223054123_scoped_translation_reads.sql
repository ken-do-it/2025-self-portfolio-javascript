create function public.hiken_detail(p_locale text,p_key text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',e.payload->>'id','field',t.field,'source_hash',t.source_hash,'text',t.translated_text)), '[]'::jsonb)
  from hiken_private.event_translations t join hiken_private.events e using(event_key)
  where t.event_key=p_key and t.locale=p_locale and t.translated_text is not null and e.missing_since is null;
$$;
create function public.hiken_coverage()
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
    'languages',jsonb_agg(jsonb_build_object('locale',locale,'events',events,'completeEvents',complete,
      'title',jsonb_build_object('done',rt,'total',tt),'details',jsonb_build_object('done',rd,'total',td)) order by locale)) from totals;
$$;
revoke all on function public.hiken_detail(text,text), public.hiken_coverage() from public,anon,authenticated;
grant execute on function public.hiken_detail(text,text), public.hiken_coverage() to service_role;

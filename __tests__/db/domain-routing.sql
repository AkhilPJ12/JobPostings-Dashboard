begin;
do $$
declare profile jsonb;
begin
  if has_function_privilege('anon','public.sync_routed_profile()','execute') then
    raise exception 'Unexpected access to internal trigger';
  end if;
  update public.jobs set job_url='https://example.org/apply', posted_date=current_date,
    source_content_hash='fixture',raw_job_payload=jsonb_build_object('source_hints',
      jsonb_build_object('domain','Supply Chain','tags','["Demand Planning","Procurement"]','seniority','Senior'))
    where id=1;
  profile:=public.get_public_job_profile(1);
  if profile #>> '{identity,category}' is distinct from 'Supply Chain'
    or profile #>> '{identity,seniority}' is distinct from 'Senior'
    or profile #> '{identity,tags}' is distinct from '["Demand Planning","Procurement"]'::jsonb
    then raise exception 'Missing classification %',profile; end if;
  update public.jobs set ai_result_source_hash='fixture',
    ai_result='{"responsibilities":["Forecast demand"],"education":["Degree"],"h1bSponsorship":"No","securityLevel":"Secret","citizenship":"US citizen"}' where id=1;
  profile:=public.get_public_job_profile(1);
  if profile #>> '{responsibilities,0}' is distinct from 'Forecast demand'
     or profile #>> '{security,securityLevel}' is distinct from 'Secret'
     or profile->>'sponsorship' is distinct from 'Not available' then raise exception 'Missing facts'; end if;
  update public.jobs set source_content_hash='new-version' where id=1;
  if public.get_public_job_profile(1)->>'sponsorship' is distinct from 'Not specified'
     then raise exception 'Stale eligibility'; end if;
  update public.jobs set is_active=false where id=1;
  if public.get_public_job_profile(1) is not null then raise exception 'Inactive profile'; end if;
end $$;
rollback;

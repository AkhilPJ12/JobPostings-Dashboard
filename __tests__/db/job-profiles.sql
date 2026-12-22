begin;
update public.jobs set job_url='https://example.org/apply', date_provenance='first_seen',
  source_content_hash='test', posted_date=current_date where id=1;

do $$
declare
  profile jsonb;
  writer oid := 'public.publish_job_profile'::regproc;
  tab regclass;
  tags text[];
begin
  foreach tab in array array['public.job_categories','public.job_tags','public.job_seniority_levels',
      'public.job_profiles','public.job_profile_tags']::regclass[] loop
    if has_table_privilege('anon',tab,'select,insert,update,delete')
      or has_table_privilege('authenticated',tab,'select,insert,update,delete')
      or has_table_privilege('service_role',tab,'insert,update,delete')
      or not (select relrowsecurity from pg_class where oid=tab) then
      raise exception 'Exposed table %',tab;
    end if;
  end loop;
  if has_function_privilege('anon',writer,'execute') or has_function_privilege('authenticated',writer,'execute')
    or not has_function_privilege('service_role',writer,'execute')
    or not has_function_privilege('anon','public.get_public_job_profile(bigint)','execute') then
    raise exception 'Incorrect profile access';
  end if;
  if public.publish_job_profile(1,'stale','Software Engineering','{APIs}')
    or public.get_public_job_profile(1) is not null then raise exception 'Accepted stale version'; end if;
  if not public.publish_job_profile(1,'test','Software Engineering','{APIs,GenAI}','Senior',
     p_required=>array['Python'],p_preferred=>array['Go'],p_sponsorship=>'Not available',
     p_security_level=>'TS/SCI') then raise exception 'Write failed'; end if;
  profile := public.get_public_job_profile(1);
  if profile #> '{identity,tags}' is distinct from '["APIs","GenAI"]'::jsonb
    or profile #>> '{identity,seniority}' is distinct from 'Senior'
    or profile #>> '{application,postedDate}' is not null
    or profile #>> '{security,securityLevel}' is distinct from 'TS/SCI'
    or profile #>> '{qualifications,preferred,0}' is distinct from 'Go'
    or profile::text like '%source_hash%' then raise exception 'Invalid profile %',profile; end if;
  for tags in select * from (values ('{}'::text[]),('{APIs,APIs}'),('{Unknown}')) t loop
    begin
      perform public.publish_job_profile(1,'test','Software Engineering',tags);
      raise exception 'Accepted invalid tags';
    exception when invalid_parameter_value then null; end;
  end loop;
  begin
    perform public.publish_job_profile(1,'test','Software Engineering','{APIs}',p_required=>array[' ']);
    raise exception 'Accepted empty requirement';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.publish_job_profile(1,'test','Software Engineering','{APIs}',p_sponsorship=>'Maybe');
    raise exception 'Accepted invalid sponsorship';
  exception when check_violation then null; end;
  if public.get_public_job_profile(1) is distinct from profile then raise exception 'Partial write'; end if;
  perform public.publish_job_profile(1,'test','Software Engineering','{Mobile}');
  profile := public.get_public_job_profile(1);
  if profile #> '{identity,tags}' is distinct from '["Mobile"]'::jsonb
     or profile->>'sponsorship' is distinct from 'Not specified' then raise exception 'Replacement failed'; end if;
  update public.jobs set date_provenance='source',posted_date=current_date-14 where id=1;
  if public.get_public_job_profile(1) is not null then raise exception 'Old profile'; end if;
  update public.jobs set posted_date=current_date,is_active=false where id=1;
  if public.get_public_job_profile(1) is not null then raise exception 'Inactive profile'; end if;
  update public.jobs set is_active=true,source_content_hash='changed' where id=1;
  if public.get_public_job_profile(1) is not null then raise exception 'Stale profile'; end if;
  delete from public.jobs where id=1;
  if exists(select from public.job_profiles) or exists(select from public.job_profile_tags)
    then raise exception 'Orphaned profile'; end if;
end $$;
rollback;

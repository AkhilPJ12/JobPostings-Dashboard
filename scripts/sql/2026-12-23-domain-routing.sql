-- Apply after 2026-12-22-job-profiles.sql in one transaction.
insert into public.job_categories(id,name) values (12,'Supply Chain') on conflict(id) do nothing;
insert into public.job_tags(id,category_id,name) values
  (99,12,'Supply Chain Operations'), (100,12,'Demand Planning'), (101,12,'Supply Planning'),
  (102,12,'Inventory Optimization'), (103,12,'Procurement'), (104,12,'Strategic Sourcing'),
  (105,12,'Supplier Management'), (106,12,'Logistics Planning'), (107,12,'Transportation Analytics'),
  (108,12,'Manufacturing Planning'), (109,12,'S&OP'), (110,12,'Supply Chain Analytics')
on conflict(id) do nothing;

-- No update of historical jobs. New routed rows publish in the same transaction as ingestion.
create or replace function public.sync_routed_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  hints jsonb := new.raw_job_payload->'source_hints';
  facts jsonb := case when new.ai_result_source_hash = new.source_content_hash then new.ai_result end;
begin
  if not new.is_active or new.source_content_hash is null or hints->>'domain' is null then return new; end if;
  if tg_op = 'UPDATE' and old.is_active and old.source_content_hash = new.source_content_hash
     and old.ai_result is not distinct from new.ai_result
     and old.ai_result_source_hash is not distinct from new.ai_result_source_hash then return new; end if;
  perform public.publish_job_profile(
    new.id,new.source_content_hash,hints->>'domain',
    array(select jsonb_array_elements_text((hints->>'tags')::jsonb)),
    p_seniority=>nullif(hints->>'seniority',''),
    p_responsibilities=>array(select distinct x from jsonb_array_elements_text(facts->'responsibilities') x),
    p_unspecified=>array(select distinct x from jsonb_array_elements_text(facts->'unspecifiedQualifications') x),
    p_education=>array(select distinct x from jsonb_array_elements_text(facts->'education') x),
    p_travel=>facts->>'travel', p_relocation=>facts->>'relocation',
    p_sponsorship=>case facts->>'h1bSponsorship' when 'Yes' then 'Available'
      when 'No' then 'Not available' else 'Not specified' end,
    p_security_level=>facts->>'securityLevel',p_citizenship=>facts->>'citizenship');
  return new;
end $$;
revoke all on function public.sync_routed_profile() from public,anon,authenticated,service_role;

create or replace trigger trg_sync_routed_profile
after insert or update of source_content_hash,ai_result,ai_result_source_hash,is_active on public.jobs
for each row execute function public.sync_routed_profile();

-- Do not replace an existing operator's URLs or enabled flags.
insert into public.companies(name,careers_url,is_active)
select seed.* from (values
  ('SpaceX','https://job-boards.greenhouse.io/spacex',true),
  ('Anduril Industries','https://job-boards.greenhouse.io/andurilindustries',true),
  ('Databricks','https://job-boards.greenhouse.io/databricks',true),
  ('Snowflake','https://jobs.ashbyhq.com/snowflake',true),
  ('Palantir','https://jobs.lever.co/palantir',true),
  ('Dell','https://enterpriseplatform.dell.com/hcmUI/CandidateExperience/en/sites/careers',true),
  ('Micron Technology','https://micron.wd1.myworkdayjobs.com/External',false),
  ('Intel','https://intel.wd1.myworkdayjobs.com/External',false),
  ('Broadcom','https://broadcom.wd1.myworkdayjobs.com/External_Career',false),
  ('Cisco Systems','https://cisco.wd5.myworkdayjobs.com/Cisco_Careers',false),
  ('HP Inc.','https://hp.wd5.myworkdayjobs.com/ExternalCareerSite',false),
  ('Workday','https://workday.wd5.myworkdayjobs.com/Workday',false),
  ('Adobe','https://adobe.wd5.myworkdayjobs.com/external_experienced',false),
  ('Palo Alto Networks','https://paloaltonetworks.wd5.myworkdayjobs.com/panwexternalcareers',false),
  ('CrowdStrike','https://crowdstrike.wd5.myworkdayjobs.com/crowdstrikecareers',false),
  ('General Dynamics Information Technology','https://gdit.wd5.myworkdayjobs.com/External_Career_Site',false),
  ('Capital One','https://capitalone.wd12.myworkdayjobs.com/Capital_One',false),
  ('Tesla','https://www.tesla.com/careers/search',false),
  ('TikTok','https://lifeattiktok.com/search/',false),
  ('ByteDance','https://joinbytedance.com/search',false),
  ('Oracle','https://careers.oracle.com/en/sites/jobsearch/jobs?location=US',false),
  ('Qualcomm','https://careers.qualcomm.com/careers',false),
  ('ADM','https://www.adm.com/en-us/culture-and-careers/join-team-adm/',false),
  ('ServiceNow','https://careers.servicenow.com/jobs/',false),
  ('ADP','https://jobs.adp.com/en/locations/north-america/united-states/',false),
  ('SAP','https://jobs.sap.com/en/job-areas/software-engineering-ai/',false),
  ('Cognizant','https://careers.cognizant.com/us-en/jobs/',false),
  ('TCS','https://www.tcs.com/careers/united-states',false),
  ('Capgemini','https://careers.capgemini.com/search/',false),
  ('EPAM Systems','https://careers.epam.com/en/jobs/united_states_of_america',false),
  ('World Wide Technology','https://www.wwt.com/help/job-openings',false),
  ('Booz Allen Hamilton','https://www.boozallen.com/careers.html',false),
  ('Leidos','https://careers.leidos.com/search-jobs',false),
  ('SAIC','https://jobs.saic.com/search/jobs',false),
  ('Lockheed Martin','https://www.lockheedmartinjobs.com/search-jobs/Software',false),
  ('Mastercard','https://careers.mastercard.com/us/en/search-results',false)
) as seed(name,careers_url,is_active)
where not exists (select from public.companies c where lower(c.name)=lower(seed.name));

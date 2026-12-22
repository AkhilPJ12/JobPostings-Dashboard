-- Apply after 2026-10-14-enrichment-health.sql, as one transaction.
-- A source job can exist before classification. Profiles are bound to a source version.
create table if not exists public.job_categories (
  id smallint primary key,
  name text not null unique check (btrim(name) <> '')
);
create table if not exists public.job_tags (
  id smallint primary key,
  category_id smallint not null references public.job_categories(id),
  name text not null unique check (btrim(name) <> '')
);
create index if not exists job_tags_category_idx on public.job_tags(category_id);

create table if not exists public.job_seniority_levels (
  id smallint primary key,
  name text not null unique check (btrim(name) <> '')
);

create table if not exists public.job_profiles (
  job_id bigint primary key references public.jobs(id) on delete cascade,
  source_hash text not null check (btrim(source_hash) <> ''),
  category_id smallint not null references public.job_categories(id),
  seniority_id smallint references public.job_seniority_levels(id),
  overview text,
  responsibilities text[] not null default '{}',
  required_qualifications text[] not null default '{}',
  preferred_qualifications text[] not null default '{}',
  unspecified_qualifications text[] not null default '{}',
  education text[] not null default '{}',
  locations text[] not null default '{}',
  work_mode text check (work_mode in ('Remote','Hybrid','Onsite')),
  employment_type text,
  travel text,
  relocation text,
  compensation text,
  sponsorship text not null default 'Not specified'
    check (sponsorship in ('Available','Not available','Not specified')),
  security_level text,
  citizenship text,
  updated_at timestamptz not null default now()
);
create index if not exists job_profiles_category_idx on public.job_profiles(category_id);
create index if not exists job_profiles_seniority_idx on public.job_profiles(seniority_id);

-- The taxonomy groups tags for browsing. Cross-category assignments are intentional.
create table if not exists public.job_profile_tags (
  job_id bigint not null references public.job_profiles(job_id) on delete cascade,
  tag_id smallint not null references public.job_tags(id),
  primary key(job_id,tag_id)
);
create index if not exists job_profile_tags_reverse_idx on public.job_profile_tags(tag_id,job_id);

alter table public.job_categories enable row level security;
alter table public.job_tags enable row level security;
alter table public.job_seniority_levels enable row level security;
alter table public.job_profiles enable row level security;
alter table public.job_profile_tags enable row level security;

-- Remove Supabase default grants. Publication must replace fields and tags atomically.
revoke all on public.job_categories, public.job_tags, public.job_seniority_levels,
  public.job_profiles, public.job_profile_tags from public, anon, authenticated, service_role;
grant select on public.job_categories, public.job_tags, public.job_seniority_levels,
  public.job_profiles, public.job_profile_tags to service_role;

insert into public.job_categories(id,name) values
  (1, 'Software Engineering'),
  (2, 'AI & Machine Learning'),
  (3, 'Data & Analytics'),
  (4, 'Cloud & Infrastructure'),
  (5, 'Cybersecurity'),
  (6, 'Quality Engineering'),
  (7, 'Hardware & Embedded'),
  (8, 'IT & Business Systems'),
  (9, 'Solutions Engineering'),
  (10, 'Product Management'),
  (11, 'Design & UX')
on conflict (id) do nothing;

insert into public.job_tags(id,category_id,name) values
  (1, 1, 'Software Development'),
  (2, 1, 'Front-end'),
  (3, 1, 'Back-end'),
  (4, 1, 'Full-stack'),
  (5, 1, 'Mobile'),
  (6, 1, 'Android'),
  (7, 1, 'iOS'),
  (8, 1, 'Web'),
  (9, 1, 'APIs'),
  (10, 1, 'Distributed Systems'),
  (11, 1, 'Developer Tools'),
  (12, 1, 'Graphics'),
  (13, 1, 'Search'),
  (14, 1, 'Technical SEO'),
  (15, 2, 'GenAI'),
  (16, 2, 'ML Engineering'),
  (17, 2, 'NLP'),
  (18, 2, 'Computer Vision'),
  (19, 2, 'MLOps'),
  (20, 2, 'AI Agents'),
  (21, 2, 'Multimodal AI'),
  (22, 2, 'Model Evaluation'),
  (23, 2, 'Inference'),
  (24, 2, 'Recommendations'),
  (25, 2, 'Forecasting'),
  (26, 2, 'Deep Learning'),
  (27, 3, 'Data Engineering'),
  (28, 3, 'Data Science'),
  (29, 3, 'Data Analytics'),
  (30, 3, 'Business Intelligence'),
  (31, 3, 'Data Platforms'),
  (32, 3, 'Databases'),
  (33, 3, 'Data Governance'),
  (34, 3, 'Data Architecture'),
  (35, 3, 'Experimentation'),
  (36, 4, 'Cloud Engineering'),
  (37, 4, 'Platform Engineering'),
  (38, 4, 'DevOps'),
  (39, 4, 'SRE'),
  (40, 4, 'Networking'),
  (41, 4, 'Observability'),
  (42, 4, 'CI/CD'),
  (43, 4, 'Data Centers'),
  (44, 4, 'Cloud Cost Management'),
  (45, 4, 'Developer Infrastructure'),
  (46, 5, 'Security Engineering'),
  (47, 5, 'Application Security'),
  (48, 5, 'Cloud Security'),
  (49, 5, 'Identity & Access'),
  (50, 5, 'Security Operations'),
  (51, 5, 'Detection & Response'),
  (52, 5, 'Privacy'),
  (53, 5, 'Governance & Risk'),
  (54, 5, 'Offensive Security'),
  (55, 5, 'Platform Security'),
  (56, 5, 'AI Security'),
  (57, 6, 'Software Testing'),
  (58, 6, 'Test Automation'),
  (59, 6, 'Manual Testing'),
  (60, 6, 'Performance Testing'),
  (61, 6, 'Hardware Testing'),
  (62, 6, 'Quality Assurance'),
  (63, 7, 'Embedded Systems'),
  (64, 7, 'Firmware'),
  (65, 7, 'Robotics'),
  (66, 7, 'Semiconductors'),
  (67, 7, 'Electronics'),
  (68, 7, 'Hardware Design'),
  (69, 7, 'GPU Computing'),
  (70, 8, 'Enterprise Applications'),
  (71, 8, 'IT Support'),
  (72, 8, 'Systems Administration'),
  (73, 8, 'CRM'),
  (74, 8, 'ERP'),
  (75, 8, 'Collaboration Systems'),
  (76, 8, 'Business Automation'),
  (77, 8, 'AV Systems'),
  (78, 9, 'Solutions Architecture'),
  (79, 9, 'Technical Support'),
  (80, 9, 'Pre-sales'),
  (81, 9, 'Implementation'),
  (82, 9, 'Forward Deployment'),
  (83, 9, 'Developer Relations'),
  (84, 9, 'Customer Engineering'),
  (85, 9, 'Partner Engineering'),
  (86, 10, 'Product Strategy'),
  (87, 10, 'Technical Product'),
  (88, 10, 'Platform Product'),
  (89, 10, 'Growth Product'),
  (90, 10, 'AI Product'),
  (91, 10, 'Data Product'),
  (92, 10, 'Product Operations'),
  (93, 11, 'Product Design'),
  (94, 11, 'UX Research'),
  (95, 11, 'Interaction Design'),
  (96, 11, 'Design Systems'),
  (97, 11, 'UI Design'),
  (98, 11, 'Design Engineering')
on conflict (id) do nothing;

insert into public.job_seniority_levels(id,name) values
  (1, 'Intern'),
  (2, 'New Grad / Entry'),
  (3, 'Mid-level'),
  (4, 'Upper Mid-level'),
  (5, 'Senior'),
  (6, 'Staff / Principal'),
  (7, 'Manager'),
  (8, 'Director / Head'),
  (9, 'Executive')
on conflict (id) do nothing;

create or replace function public.get_job_taxonomy() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'categories', (select jsonb_object_agg(c.name, (
      select jsonb_agg(t.name order by t.id) from public.job_tags t where t.category_id=c.id
    )) from public.job_categories c),
    'seniority', (select jsonb_agg(name order by id) from public.job_seniority_levels)
  );
$$;

-- Service workers supply extracted fields by name. Identity, employer and dates
-- always come from the source. An omitted optional field resets the prior value.
create or replace function public.publish_job_profile(
  p_job_id bigint, p_source_hash text, p_category text, p_tags text[],
  p_seniority text default null, p_overview text default null,
  p_responsibilities text[] default '{}', p_required text[] default '{}',
  p_preferred text[] default '{}', p_unspecified text[] default '{}',
  p_education text[] default '{}', p_locations text[] default '{}',
  p_work_mode text default null, p_employment_type text default null,
  p_travel text default null, p_relocation text default null,
  p_compensation text default null, p_sponsorship text default 'Not specified',
  p_security_level text default null, p_citizenship text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  category_key smallint;
  level_key smallint;
  tag_keys smallint[];
  items text[];
  field_name text;
begin
  perform 1 from public.jobs where id=p_job_id and is_active
    and source_content_hash=p_source_hash for update;
  if not found then return false; end if;

  select id into category_key from public.job_categories where name=p_category;
  select id into level_key from public.job_seniority_levels where name=p_seniority;
  select array_agg(id) into tag_keys from public.job_tags where name=any(p_tags);
  if category_key is null or (p_seniority is not null and level_key is null)
     or tag_keys is null or array_ndims(p_tags) <> 1
     or cardinality(tag_keys) <> cardinality(p_tags) then
    raise exception 'Unknown category or seniority, or empty, duplicate or unknown tags' using errcode='22023';
  end if;

  for field_name, items in select * from (values
    ('responsibilities',p_responsibilities), ('required',p_required),
    ('preferred',p_preferred), ('unspecified',p_unspecified),
    ('education',p_education), ('locations',p_locations)
  ) fields loop
    if items is null or array_ndims(items)>1 or exists (
      select from unnest(items) x where x is null or x !~ '[^[:space:]]'
    ) or cardinality(items) <> (select count(distinct x) from unnest(items) x) then
      raise exception 'Invalid list for %',field_name using errcode='22023';
    end if;
  end loop;

  insert into public.job_profiles as profile (
    job_id,source_hash,category_id,seniority_id,overview,responsibilities,
    required_qualifications,preferred_qualifications,unspecified_qualifications,
    education,locations,work_mode,employment_type,travel,relocation,compensation,
    sponsorship,security_level,citizenship
  ) values (
    p_job_id,p_source_hash,category_key,level_key,nullif(btrim(p_overview),''),p_responsibilities,
    p_required,p_preferred,p_unspecified,p_education,p_locations,p_work_mode,
    nullif(btrim(p_employment_type),''),nullif(btrim(p_travel),''),nullif(btrim(p_relocation),''),
    nullif(btrim(p_compensation),''),p_sponsorship,nullif(btrim(p_security_level),''),
    nullif(btrim(p_citizenship),'')
  ) on conflict (job_id) do update set
    source_hash=excluded.source_hash,category_id=excluded.category_id,
    seniority_id=excluded.seniority_id,overview=excluded.overview,
    responsibilities=excluded.responsibilities,required_qualifications=excluded.required_qualifications,
    preferred_qualifications=excluded.preferred_qualifications,
    unspecified_qualifications=excluded.unspecified_qualifications,education=excluded.education,
    locations=excluded.locations,work_mode=excluded.work_mode,employment_type=excluded.employment_type,
    travel=excluded.travel,relocation=excluded.relocation,compensation=excluded.compensation,
    sponsorship=excluded.sponsorship,security_level=excluded.security_level,
    citizenship=excluded.citizenship,updated_at=now();

  delete from public.job_profile_tags where job_id=p_job_id and not (tag_id=any(tag_keys));
  insert into public.job_profile_tags(job_id,tag_id)
    select p_job_id, unnest(tag_keys) on conflict do nothing;
  return true;
end $$;

-- Reuse the existing eligibility window and source provenance rules.
create or replace function public.get_public_job_profile(p_id bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'identity',jsonb_build_object(
      'title',j.title,'company',r.company,'department',case when j.source_field_provenance->>'department'='structured' then nullif(btrim(j.department),'') end,
      'category',c.name,'seniority',l.name,'tags',(
        select jsonb_agg(t.name order by t.id) from public.job_profile_tags m
        join public.job_tags t on t.id=m.tag_id where m.job_id=p.job_id)),
    'overview',coalesce(p.overview,r.summary),
    'responsibilities',p.responsibilities,
    'qualifications',jsonb_build_object(
      'required',case when cardinality(p.required_qualifications)>0 then p.required_qualifications else r.required_qualifications end,
      'preferred',case when cardinality(p.preferred_qualifications)>0 then p.preferred_qualifications else r.preferred_qualifications end,
      'unspecified',p.unspecified_qualifications),
    'education',p.education,
    'workArrangement',jsonb_build_object(
      'locations',case when cardinality(p.locations)>0 then p.locations
        when nullif(btrim(j.location),'') is not null then array[j.location] else '{}'::text[] end,
      'workMode',coalesce(p.work_mode,case when r.location_type in ('Remote','Hybrid','Onsite') then r.location_type end),
      'employmentType',coalesce(p.employment_type,r.employment_type),
      'travel',p.travel,'relocation',p.relocation),
    'compensation',coalesce(p.compensation,r.pay_range),
    'sponsorship',p.sponsorship,
    'security',jsonb_build_object('securityLevel',p.security_level,'citizenship',p.citizenship),
    'application',jsonb_build_object('postedDate',case when j.date_provenance='source' then j.posted_date end,
      'deadline',j.end_date,'applicationUrl',j.job_url))
  from public.job_profiles p
  join public.jobs j on j.id=p.job_id and j.source_content_hash=p.source_hash
  join public.job_read_model r on r.id=p.job_id
  join public.job_categories c on c.id=p.category_id
  left join public.job_seniority_levels l on l.id=p.seniority_id
  where p.job_id=p_id and j.is_active and j.posted_date between current_date-13 and current_date
    and (j.end_date is null or j.end_date>=current_date)
    and j.job_url ~ '^https?://[^/[:space:]]+' and btrim(j.title)<>''
    and exists(select from public.job_profile_tags m where m.job_id=p.job_id);
$$;

revoke all on function public.publish_job_profile from public, anon, authenticated;
grant execute on function public.publish_job_profile to service_role;
revoke all on function public.get_public_job_profile(bigint), public.get_job_taxonomy() from public;
grant execute on function public.get_public_job_profile(bigint), public.get_job_taxonomy()
  to anon, authenticated, service_role;
notify pgrst, 'reload schema';

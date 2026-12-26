-- Apply after 2026-12-23-domain-routing.sql, as one transaction.
-- 1. Search matches every word in any order instead of one exact phrase.
-- 2. Job type, visa and clearance stated in a posting's own text become public.

-- Words are split on punctuation. Names that punctuation would destroy get their own word.
create or replace function public.normalize_search_text(value text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select btrim(regexp_replace(
    regexp_replace(replace(replace(lower(coalesce(value,'')),'c++',' cplusplus '),'c#',' csharp '),
      '(^|[^[:alnum:]])\.net($|[^[:alnum:]])', '\1 dotnet \2', 'g'),
    '[^[:alnum:]]+', ' ', 'g'))
$$;

-- Same fields and provenance policy as the public job. Unlike the older search text,
-- unproven scraper-written summaries are left out.
alter table public.jobs add column if not exists search_vector tsvector generated always as (
  to_tsvector('simple'::regconfig, public.normalize_search_text(
    coalesce(title,'') || ' ' || coalesce(location,'') || ' ' ||
    coalesce(case when source_field_provenance->>'department' = 'structured' then department
      when ai_result_source_hash = source_content_hash then ai_result->>'department' end,'') || ' ' ||
    coalesce(description,'') || ' ' ||
    coalesce(case when source_field_provenance->>'summary' = 'structured' then summary end,'') || ' ' ||
    coalesce(case when ai_result_source_hash = source_content_hash then ai_result->>'summary' end,'')))
) stored;
create index if not exists idx_jobs_search_vector on public.jobs using gin (search_vector);

-- 'text' marks an explicit statement found in the posting by lib/modules/ingestion/facts.ts.
create or replace view public.job_read_model as
select j.id, j.external_job_id, j.company_id, c.name as company, c.color as company_color,
  c."Company_icon" as company_icon, j.title, j.location,
  coalesce(case when j.source_field_provenance->>'location_type' = 'structured' then j.location_type end,
    case when j.ai_result_source_hash = j.source_content_hash then j.ai_result->>'locationType' end) as location_type,
  coalesce(case when j.source_field_provenance->>'department' = 'structured' then j.department end,
    case when j.ai_result_source_hash = j.source_content_hash then j.ai_result->>'department' end) as department,
  coalesce(case when j.source_field_provenance->>'employment_type' in ('structured','text') then j.employment_type end,
    case when j.ai_result_source_hash = j.source_content_hash then j.ai_result->>'employmentType' end) as employment_type,
  j.posted_date, j.first_seen_at::date as first_seen_date, j.date_provenance,
  j.end_date, j.description,
  coalesce(case when j.ai_result_source_hash = j.source_content_hash then j.ai_result->>'summary' end,
    case when j.source_field_provenance->>'summary' = 'structured' then nullif(j.summary,'') end) as summary,
  (j.ai_result_source_hash = j.source_content_hash and j.ai_result ? 'summary') as summary_generated,
  coalesce(case when j.source_field_provenance->>'pay_range' = 'structured' then nullif(j.pay_range,'Not specified') end,
    case when j.ai_result_source_hash = j.source_content_hash then j.ai_result->>'payRange' end) as pay_range,
  coalesce(case when j.source_field_provenance->>'h1b_sponsorship' in ('structured','text') then nullif(j.h1b_sponsorship,'N/A') end,
    case when j.ai_result_source_hash = j.source_content_hash then j.ai_result->>'h1bSponsorship' end) as h1b_sponsorship,
  coalesce(case when j.source_field_provenance->>'security_clearance' in ('structured','text') then nullif(j.security_clearance,'N/A') end,
    case when j.ai_result_source_hash = j.source_content_hash then j.ai_result->>'securityClearance' end) as security_clearance,
  case when j.source_field_provenance->>'required_qualifications' = 'structured'
    then coalesce(j.required_qualifications,'{}'::text[])
    when j.ai_result_source_hash = j.source_content_hash and
      jsonb_typeof(j.ai_result->'requiredQualifications') = 'array'
    then array(select jsonb_array_elements_text(j.ai_result->'requiredQualifications'))
    else '{}'::text[] end as required_qualifications,
  case when j.source_field_provenance->>'preferred_qualifications' = 'structured'
    then coalesce(j.preferred_qualifications,'{}'::text[])
    when j.ai_result_source_hash = j.source_content_hash and
      jsonb_typeof(j.ai_result->'preferredQualifications') = 'array'
    then array(select jsonb_array_elements_text(j.ai_result->'preferredQualifications'))
    else '{}'::text[] end as preferred_qualifications,
  j.job_url, j.is_active, j.visible_search_text as search_text
from public.jobs j join public.companies c on c.id = j.company_id;

create or replace function public.search_jobs(p_query jsonb default '{}'::jsonb)
returns jsonb language sql stable security definer set search_path = '' set work_mem = '16MB' as $$
with params as (select
  greatest(1,least(case when p_query->>'page' ~ '^[0-9]{1,6}$' then (p_query->>'page')::integer else 1 end,100000)) as page,
  greatest(1,least(case when p_query->>'pageSize' ~ '^[0-9]{1,3}$' then (p_query->>'pageSize')::integer else 20 end,100)) as page_size,
  coalesce(p_query->>'sort','recent') as sort,
  coalesce(p_query->>'datePosted','all') as date_posted),
words as (
  select distinct word, to_tsquery('simple', word || case when length(word) >= 3 then ':*' else '' end) as query
  from regexp_split_to_table(public.normalize_search_text(left(coalesce(p_query->>'q',''),160)), ' ') word
  where word <> ''
), hits as materialized (
  select w.word, j.id from words w join public.jobs j on j.search_vector @@ w.query
  where j.is_active and j.posted_date between current_date - 13 and current_date
  union
  select w.word, j.id from words w
    join public.companies c on to_tsvector('simple', public.normalize_search_text(c.name)) @@ w.query
    join public.jobs j on j.company_id = c.id
  where j.is_active and j.posted_date between current_date - 13 and current_date
), matches as materialized (
  select id from hits group by id having count(*) = (select count(*) from words)
), filtered as (
  select r.id,r.company,r.title,r.posted_date,
    -- A role named in the search belongs above a role that only mentions it.
    not exists (select from words w
      where not to_tsvector('simple', public.normalize_search_text(r.title || ' ' || r.company)) @@ w.query) as named
  from public.job_read_model r cross join params p
  where r.is_active and r.posted_date between current_date - 13 and current_date
    and (r.end_date is null or r.end_date >= current_date)
    and (not exists (select from words) or r.id in (select id from matches))
    and (coalesce(jsonb_array_length(p_query->'companies'),0) = 0 or r.company in (select jsonb_array_elements_text(p_query->'companies')))
    and (coalesce(jsonb_array_length(p_query->'locationTypes'),0) = 0 or coalesce(r.location_type,'Unknown') in (select jsonb_array_elements_text(p_query->'locationTypes')))
    and (coalesce(jsonb_array_length(p_query->'departments'),0) = 0 or coalesce(r.department,'Unknown') in (select jsonb_array_elements_text(p_query->'departments')))
    and (coalesce(jsonb_array_length(p_query->'employmentTypes'),0) = 0 or coalesce(r.employment_type,'Unknown') in (select jsonb_array_elements_text(p_query->'employmentTypes')))
    and (coalesce(jsonb_array_length(p_query->'visaSponsorship'),0) = 0 or coalesce(nullif(r.h1b_sponsorship,'N/A'),'Unknown') in (select jsonb_array_elements_text(p_query->'visaSponsorship')))
    and (coalesce(jsonb_array_length(p_query->'securityClearance'),0) = 0 or coalesce(nullif(r.security_clearance,'N/A'),'Unknown') in (select jsonb_array_elements_text(p_query->'securityClearance')))
    and (p.date_posted = 'all' or r.posted_date >= current_date -
      case p.date_posted when 'today' then 0 when '7days' then 6 else 13 end)
), page_ids as (
  select f.id,f.company,f.title,f.posted_date,f.named from filtered f cross join params p
  order by
    case when p.sort = 'company' then f.company end asc,
    case when p.sort = 'title' then f.title end asc,
    case when p.sort = 'recent' then f.named end desc,
    case when p.sort = 'recent' then f.posted_date end desc,
    f.id desc
  limit (select page_size from params)
  offset (select (page - 1) * page_size from params)
), page_rows as (
  select r.*, row_number() over (order by
    case when p.sort = 'company' then i.company end asc,
    case when p.sort = 'title' then i.title end asc,
    case when p.sort = 'recent' then i.named end desc,
    case when p.sort = 'recent' then i.posted_date end desc,
    i.id desc) as page_order
  from page_ids i join public.job_read_model r on r.id = i.id cross join params p
)
select jsonb_build_object('jobs',coalesce((select jsonb_agg(to_jsonb(r) - 'description' - 'required_qualifications' - 'preferred_qualifications' - 'page_order' - 'search_text' order by r.page_order) from page_rows r),'[]'::jsonb),
  'total',(select count(*) from filtered), 'page',(select page from params),
  'pageSize',(select page_size from params));
$$;

revoke all on function public.normalize_search_text(text) from public, anon, authenticated;
grant execute on function public.normalize_search_text(text) to service_role;
-- Scrapers read first-seen dates before saving jobs that carry no posting date.
grant select on public.job_source_identities to service_role;
notify pgrst, 'reload schema';

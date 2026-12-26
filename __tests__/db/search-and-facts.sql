begin;
do $$
declare term text; expected integer; found integer;
begin
  update public.jobs set title='Senior Software Engineer', location='Austin, TX',
    description='Build C++ and .NET services with full-stack teams. Knowledge of AI/ML helps. Email us at sea.',
    summary='UnprovenWord', source_field_provenance='{}' where id=1;
  for term, expected in select * from (values
    ('software engineer',1), ('engineer software',1), ('Engineer, Software',1), ('amazon engineer',1),
    ('amaz austin',1), ('full stack',1), ('full-stack',1), ('c++',1), ('C#',0), ('.net',1), ('ai',1),
    ('ml engineer',1), ('se',0), ('software nurse',0), ('meta engineer',0), ('UnprovenWord',0),
    ('%',1), (''' | & ! :* ()',1), ('engineer & !software',1), ('engineer engineer',1)
  ) cases loop
    found := (public.search_jobs(jsonb_build_object('q',term))->>'total')::integer;
    if found <> expected then raise exception 'Search % returned %, expected %',term,found,expected; end if;
  end loop;

  -- The default order puts roles named in the search above newer roles that only mention it.
  insert into public.jobs(company_id,external_job_id,title,description,posted_date) values
    (1,'mention','Data Analyst','Work with every software engineer.',current_date);
  update public.jobs set posted_date=current_date-1 where id=1;
  if public.search_jobs('{"q":"software engineer"}') #>> '{jobs,0,title}' <> 'Senior Software Engineer'
    or public.search_jobs('{}') #>> '{jobs,0,title}' <> 'Data Analyst' then
    raise exception 'Search order is wrong';
  end if;
  if public.search_jobs('{"q":"software engineer","sort":"title"}') #>> '{jobs,0,title}' <> 'Data Analyst' then
    raise exception 'Explicit sort was ignored';
  end if;

  -- Statements from the posting are public. Unproven values stay hidden.
  update public.jobs set employment_type='Full-time', h1b_sponsorship='No', security_clearance='Yes' where id=1;
  if (public.search_jobs('{"employmentTypes":["Full-time"]}')->>'total')::integer <> 0 then
    raise exception 'Unproven job type is public';
  end if;
  update public.jobs set source_field_provenance=
    '{"employment_type":"structured","h1b_sponsorship":"text","security_clearance":"text"}' where id=1;
  if (public.search_jobs('{"employmentTypes":["Full-time"],"visaSponsorship":["No"],"securityClearance":["Yes"]}')
      ->>'total')::integer <> 1 or not public.get_job_facets()->'visaSponsorship' @> '[{"value":"No","count":1}]' then
    raise exception 'Stated facts are missing';
  end if;
  if has_function_privilege('anon','public.normalize_search_text(text)','execute')
    or has_table_privilege('anon','public.job_read_model','select') then
    raise exception 'Unexpected public access';
  end if;
end $$;
rollback;

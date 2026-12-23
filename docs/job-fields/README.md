# Job fields for the dashboard

The [schema](job.schema.json) describes the record shown to candidates. The [Meta example](meta.example.json) is a condensed illustration based on a [New York posting](https://www.metacareers.com/profile/job_details/957354176761521). Only the visible location is included. A collector should expand additional locations. The example uses the employer page containing Apply.

## Classification

Choose one primary category for a relevant posting. Map the employer’s department, job family and title to likely categories, then confirm the main work from the responsibilities. Specific duties outweigh broad labels. Keep department exactly as supplied when present. Leave it empty when missing.

Pick one or more [domain tags](taxonomy.json). The groups below organize the vocabulary for browsing. Cross-category tags are allowed. Choose only specialties supported by the work. Keep tool names, job titles, employer names and seniority out of tags. For example, a developer working on a legal product can be in Software Engineering with Back-end and APIs. A legal counsel opening mentioning software falls outside this taxonomy.

| Category | Domain tags |
|---|---|
| Software Engineering | Software Development, Front-end, Back-end, Full-stack, Mobile, Android, iOS, Web, APIs, Distributed Systems, Developer Tools, Graphics, Search, Technical SEO |
| AI & Machine Learning | GenAI, ML Engineering, NLP, Computer Vision, MLOps, AI Agents, Multimodal AI, Model Evaluation, Inference, Recommendations, Forecasting, Deep Learning |
| Data & Analytics | Data Engineering, Data Science, Data Analytics, Business Intelligence, Data Platforms, Databases, Data Governance, Data Architecture, Experimentation |
| Cloud & Infrastructure | Cloud Engineering, Platform Engineering, DevOps, SRE, Networking, Observability, CI/CD, Data Centers, Cloud Cost Management, Developer Infrastructure |
| Cybersecurity | Security Engineering, Application Security, Cloud Security, Identity & Access, Security Operations, Detection & Response, Privacy, Governance & Risk, Offensive Security, Platform Security, AI Security |
| Quality Engineering | Software Testing, Test Automation, Manual Testing, Performance Testing, Hardware Testing, Quality Assurance |
| Hardware & Embedded | Embedded Systems, Firmware, Robotics, Semiconductors, Electronics, Hardware Design, GPU Computing |
| IT & Business Systems | Enterprise Applications, IT Support, Systems Administration, CRM, ERP, Collaboration Systems, Business Automation, AV Systems |
| Solutions Engineering | Solutions Architecture, Technical Support, Pre-sales, Implementation, Forward Deployment, Developer Relations, Customer Engineering, Partner Engineering |
| Product Management | Product Strategy, Technical Product, Platform Product, Growth Product, AI Product, Data Product, Product Operations |
| Design & UX | Product Design, UX Research, Interaction Design, Design Systems, UI Design, Design Engineering |
| Supply Chain | Supply Chain Operations, Demand Planning, Supply Planning, Inventory Optimization, Procurement, Strategic Sourcing, Supplier Management, Logistics Planning, Transportation Analytics, Manufacturing Planning, S&OP, Supply Chain Analytics |

Use Software Development for a clearly general software role. If the domain itself is unclear, hold the posting for review before publication. Skip confirmed out-of-scope openings.

## Proposed seniority scale

Use the employer’s explicit level and role scope first. Apply the year bands only as a fallback for a clear minimum of total relevant professional experience. Do not add overlapping requirements or count preferred experience. Preserve alternatives in qualifications. If alternative paths point to different bands and scope is inconclusive, leave seniority empty.

| Level | Evidence |
|---|---|
| Intern | Explicit internship or co-op |
| New Grad / Entry | Graduate or entry posting, or 0–1 years |
| Mid-level | 2–3 years |
| Upper Mid-level | 4–5 years |
| Senior | Senior scope or 6–9 years |
| Staff / Principal | Staff, principal or distinguished scope. For 10+ years, require evidence of cross-team technical direction, otherwise retain Senior |
| Manager | Direct people management, including senior managers |
| Director / Head | Explicit department or organization leadership |
| Executive | VP or executive scope |

Manager, director and executive require responsibility for people or an organization. Product Manager, a bank AVP grade, or a listing marked “Manager, IC” does not establish this by itself. Do not infer entry level from a missing experience requirement. Leave multi-level listings unresolved when no single level fits.

## Display rules

| Section | What to keep |
|---|---|
| Identity | Title, company, optional source department, one category, multiple domain tags, seniority |
| Overview | One concise paragraph combining company, team and objective |
| Responsibilities | Separate actions or outcomes |
| Qualifications | Required, preferred and unspecified lists. Include tools, domain skills and experience here. Nice-to-have goes under preferred. Keep “one of” alternatives together. A team stack alone does not establish a requirement |
| Education | Degrees, acceptable equivalents and education alternatives. Preserve required or preferred wording |
| Work arrangement | Locations, work mode, employment type, travel and relocation |
| Compensation | One display value for a fixed amount or range. Keep the original unit, currency notation and relevant region or level in the text. Preserve multiple bands on separate lines. Omit perks, bonus and equity fields. Flag contradictory bands for review |
| Sponsorship | Available, Not available or Not specified. Interpret for this role and location. Do not infer sponsorship from an application question, citizenship or silence |
| Security | Security level and citizenship as independent text fields. Include timing and polygraph in the level text. Only use explicit citizenship statements |
| Application | Employer posting date, deadline and a single application URL. Prefer a stable direct application link, otherwise use the employer listing containing Apply. Never substitute first seen for a missing posting date |

For conditional sponsorship, retain the exact restriction in plain language within qualifications. For example, if support covers transfers but eligibility for a new petition depends on location, use Not specified for the general filter and show the transfer restriction next to sponsorship. Use Not available when the posting explicitly rules out support for that role. General visa support does not guarantee H-1B support.

Missing scalar values are null, displayed as “Not specified”. Missing lists are empty. Hide empty sections. Preserve explicit negatives such as “No clearance required”. Extract eligibility and compensation before omitting generic equal opportunity, accommodation and privacy boilerplate.

## Database integration

Apply the [migration](../../scripts/sql/2026-12-22-job-profiles.sql) in one transaction after the October migrations. Then apply [domain routing](../../scripts/sql/2026-12-23-domain-routing.sql) for automatic publication on new source versions. Use `get_job_taxonomy()` to load categories, domain tags and seniority. Keep the JSON files and seed data synchronized. CI compares them on a disposable database.

Scrapers continue writing to `jobs`. The routing trigger calls `publish_job_profile` with the job ID, current source hash, category, tags and optional fields. A false result means the job is missing, inactive or changed. Invalid vocabulary raises an error. A successful write replaces the entire profile and tag set. Pass all fields you want to retain. The trigger publishes classification even while AI is off. It copies validated evidence fields only from a matching enrichment result.

Use `get_public_job_profile(p_id)` to read a current profile. It returns null for missing, unpublished, stale or ineligible jobs. The existing dashboard can keep using `get_public_job`. Profiles reuse the source application link, dates and employer. Empty overview, qualification groups (required and preferred), locations, work mode, employment type and compensation can fall back to the curated job data. Deleting a source job also deletes its profile and tag links.

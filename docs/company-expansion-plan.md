# Employer expansion research plan

1. Reconcile the requested employers with the active registry and configured companies. Flag ambiguous names, shared boards and overlapping brands. Keep existing coverage.
2. Check official careers pages, board links and platform documentation. Distinguish employer pages from application hosts and confirmed listing feeds. Record access failures and missing evidence.
3. Sample public jobs read-only across platforms. Inspect US location, posting date, requisition identity, employer categories and responsibilities. Include positive, negative and borderline examples in IT, product, AI and supply chain. Skip protected endpoints. No production writes or AI calls.
4. Compare the scope with the existing taxonomy. Propose exclusions, a supply chain policy and rollout order. Report coverage, sample limits and unresolved decisions before implementation.

## Recommendation after research

Research snapshot taken December 23, 2026 UTC. Pilot seven employers on Greenhouse, Ashby and Amazon search. Then test Workday as one shared collector with employer-specific settings. Keep the current 26 integrations and the configured American Airlines entry. No change to schedules, AI, schema, company rows or production jobs in this review.

I counted **52 distinct requested employers** including ADM, treating both Anduril spellings as one, HP as HP Inc., and Worldwide Technologies as World Wide Technology (WWT). Of those, **16 are already registered** and **36 would be additions**. This yields 63 configured companies if all are added. AMD is a separate optional 64th company. TikTok and ByteDance get separate company identities with duplicate detection.

### Sample results

The sample used public listings without logging in, submitting forms or writing to the dashboard. The table uses the last 14 completed UTC calendar dates, December 9–22 inclusive, based on the date printed in the source timestamp. Count one listed record per distinct ID within each board. The final column is **before** relevance, expiration and cross-board duplicate checks. Every record there contained a description field with content. These are sample counts, not a daily forecast.

| Board | Rows received | US location match | US and recent |
|---|---:|---:|---:|
| [SpaceX](https://boards-api.greenhouse.io/v1/boards/spacex/jobs) | 3,614 | 3,438 | 508 |
| [Anduril Industries](https://boards-api.greenhouse.io/v1/boards/andurilindustries/jobs) | 2,649 | 2,510 | 402 |
| [Databricks](https://boards-api.greenhouse.io/v1/boards/databricks/jobs) | 729 | 373 | 29 |
| [Anthropic](https://boards-api.greenhouse.io/v1/boards/anthropic/jobs) | 736 | 596 | 102 |
| [OpenAI](https://api.ashbyhq.com/posting-api/job-board/openai) | 891 | 653 | 97 |
| [Snowflake](https://api.ashbyhq.com/posting-api/job-board/snowflake) | 399 | 230 | 42 |
| [Amazon, first 100 supply-chain search results](https://amazon.jobs/en/search.json?base_query=supply%20chain&country=USA&sort=recent&result_limit=100) | 100 | 100 | 100 |
| **Total** | **9,118** | **7,900** | **1,280** |

- Greenhouse used first_published and US office labels. Databricks often gives city and state only. Matching country alone identified eight US records. Recognizing clear US state names raised that to 373. Ambiguous locations such as Remote - Georgia were left for review. Office association can still overstate applicant eligibility.
- Ashby used primary country and [publishedAt](https://developers.ashbyhq.com/docs/public-job-posting-api), the last publication, which can include reposts. Secondary US locations can be missed. Amazon used country_code and posted_date. Of 100 Amazon results, 80 had a mixed IT and operations label. A query hit alone is insufficient.
- Separately, 11 Workday boards each returned 20 listing rows and one sampled job description, including overseas jobs. Dell returned 20 Oracle records. [Palantir's Lever feed](https://api.lever.co/v0/postings/palantir?mode=json) returned 315 records with 246 US country matches. Avoid treating creation time as a confirmed posting date. These additional probes are outside the seven-board totals.
- See [10 reviewed examples](company-sample-review.csv). These are proposed decisions from the job text. They do not measure classifier accuracy or prove that every link still accepts applications.

### Proposed role boundaries

Keep all [11 current categories](job-fields/README.md), including hardware, embedded, design, IT support, product and AI. Add **Supply Chain** as a twelfth category. Proposed tags are Demand Planning, Supply Planning, Inventory Optimization, Procurement, Strategic Sourcing, Supplier Management, Logistics Planning, Transportation Analytics, Manufacturing Planning, S&OP and Supply Chain Analytics.

| Work performed | Routing |
|---|---|
| Forecast demand, plan production, manage suppliers or optimize logistics | Supply Chain |
| Configure SAP, Oracle SCM, warehouse or transportation systems | IT & Business Systems, with ERP or supply-chain system tags |
| Build forecasting models or data pipelines | AI & Machine Learning or Data & Analytics, with a supply-chain tag |
| Own product roadmap and customer outcomes | Product Management, even inside an engineering group |
| Coordinate delivery or manage projects without product ownership | Review separately. Avoid automatically labeling program managers as product managers |
| Clinical care, medical coding, legal practice, accounting, retail sales, picking, packing or driving | Exclude. Keep technical roles serving those industries |

Classify by primary deliverables. Use employer groups to narrow the search and responsibilities to resolve overlap. Keep mixed departments in review. Preserve explicit sponsorship, citizenship and clearance wording separately. A [Workday federal posting](https://workday.wd5.myworkdayjobs.com/Workday/job/USAVAReston/Software-Development-Engineer---US-Federal_JR-0111561) described an active clearance as preferred, while [GDIT](https://gdit.wd5.myworkdayjobs.com/External_Career_Site/job/International/DCO-Administrator---Cybersecurity-Administrator-Senior_RQ234061) explicitly required an existing Secret clearance. The GDIT example was international. Do not infer sponsorship or eligibility from the employer name.

## Employer inventory

### Already registered (16)

The [existing audit](career-source-audit.md) covers all 26 scrapers and American Airlines. The seven-board sample above refreshed Amazon, Anthropic and OpenAI. The remaining existing sources below use earlier findings, pending new end-to-end tests.

| Group | Employers | First check |
|---|---|---|
| Structured listings | Amazon, IBM, Anthropic, OpenAI, JPMorgan Chase | Use job family, department and team together. Check dates, Oracle redirects and US filters. |
| Hardware and platforms | Apple, NVIDIA, Microsoft, Texas Instruments | Restore saved filters in actual requests. Separate manufacturing planning from production labor. |
| Branded search | Google, Meta, Salesforce, Intuit | Verify US locations, role details and redirects. Compare Salesforce with Workday. |
| Consulting | Accenture, Deloitte, Infosys | Separate technical delivery, ERP and supply planning from audit, tax and nontechnical advisory. |

Retain the ten other registered sources. Prioritize the stale Visa feed, failed Walmart search and broad CVS filters alongside the shared Workday work.

### New boards with returned listings (17)

The first five links identify employer pages. The Workday links identify board tenants where list and detail responses were sampled. A successful read does not prove all country filters, pagination, application handoffs or usage permissions.

| Employer | Observed source | Selection notes |
|---|---|---|
| [SpaceX](https://www.spacex.com/careers/jobs/) | Greenhouse | Software, avionics, sourcing and planning. Exclude unrelated sales and legal jobs. |
| [Anduril Industries](https://www.anduril.com/open-roles) | Greenhouse | Nested department names. Look for product and autonomy roles under engineering. |
| [Databricks](https://www.databricks.com/company/careers/open-positions) | Greenhouse | Inspect field engineering versus sales and normalize state-only locations. |
| [Snowflake](https://careers.snowflake.com/us/en/search-results) | Ashby | Engineering and solution engineering. Branded page denied the direct request. Verify board parity. |
| [Palantir](https://www.palantir.com/careers/open-positions/) | Lever | Team and country available. Check forward-deployed work and clearance wording. |
| [Intel](https://intel.wd1.myworkdayjobs.com/External) | Workday | Separate supply chain, IT, silicon, platform and software groups. Some listings are over 30 days old. |
| [Micron Technology](https://micron.wd1.myworkdayjobs.com/External) | Workday and [Eightfold front end](https://careers.micron.com/careers) | Broad engineering groups. Confirm details and match IDs across hosts. |
| [Broadcom](https://broadcom.wd1.myworkdayjobs.com/External_Career) | Workday | Include ASIC and verification by duties. Filtering only IT would miss hardware. |
| [Cisco Systems](https://cisco.wd5.myworkdayjobs.com/Cisco_Careers) | Workday linked from [Cisco](https://careers.cisco.com/global/en/search-results) | Separate Engineering, Information Technology and Supply Chain groups. |
| [HP Inc.](https://hp.wd5.myworkdayjobs.com/ExternalCareerSite) | Workday | Software, Data & IT, Supply Chain & Operations. Enforce country on details. |
| [Adobe](https://adobe.wd5.myworkdayjobs.com/external_experienced) | Workday | Experienced board. Check [Adobe careers](https://careers.adobe.com/us/en/search-results/) for missing university roles. |
| [Workday](https://workday.wd5.myworkdayjobs.com/Workday) | Workday | Distinct engineering, product strategy and analytics groups. |
| [Palo Alto Networks](https://paloaltonetworks.wd5.myworkdayjobs.com/panwexternalcareers) | Workday and [branded search](https://jobs.paloaltonetworks.com/en/search-jobs) | Cybersecurity, engineering, product, IT and customer engineering. Old SmartRecruiters lookup was empty. |
| [CrowdStrike](https://crowdstrike.wd5.myworkdayjobs.com/crowdstrikecareers) | Workday | Uses Job_Family instead of jobFamilyGroup. Test product engineering and IT separately. |
| [General Dynamics Information Technology](https://gdit.wd5.myworkdayjobs.com/External_Career_Site) | Workday | Core Technology and Supply Chain Management. Distinguish current clearance from ability to obtain one. |
| [Capital One](https://capitalone.wd12.myworkdayjobs.com/Capital_One) | Workday | AI/ML, Cyber, Data Engineering, Software Engineering and Product. Exclude retail banking. |
| [Dell](https://enterpriseplatform.dell.com/hcmUI/CandidateExperience/en/sites/careers) | Oracle Recruiting | Branded page redirected. Sample titles included sales and engineering. Some family fields empty. |

### Remaining requested additions (19)

These are discovery leads. Filter ideas below require validation against listings. Access failures and empty responses remain unresolved.

| Employer | Evidence and next check |
|---|---|
| [Tesla](https://www.tesla.com/careers/search/job/supply-chain-manager-indirect-procurement-262820) | Indexed procurement posting. Search returned 403. Verify permitted US department search including engineering and supply chain. |
| [TikTok](https://lifeattiktok.com/search/) | Category, program and location controls. Compare US IDs with ByteDance. |
| [ByteDance](https://joinbytedance.com/search) | Original careers host redirects to Join ByteDance. Check posted role IDs and team names independently. |
| [Oracle](https://careers.oracle.com/en/sites/jobsearch/jobs) | Job function and categories in the portal. Test feed returned an HTML error page despite status 200. Verify the actual listing route. |
| [Qualcomm](https://careers.qualcomm.com/careers) | Eightfold indicators. Check job function, embedded, chip design and supply planning. |
| [ADM](https://www.adm.com/en-us/culture-and-careers/join-team-adm/) | Archer Daniels Midland links to BrassRing. Separate procurement, planning, ERP and analytics from plant labor. |
| [ServiceNow](https://careers.servicenow.com/jobs/jbr0005679/staff-software-engineer-software/) | US job indexed. Direct search denied access. SmartRecruiters returned only one Italian role. Do not rely on that feed. |
| [ADP](https://jobs.adp.com/en/locations/north-america/united-states/) | US landing page indexed. Direct request blocked. Locate product and engineering groups separately from payroll operations. |
| [SAP](https://jobs.sap.com/en/job-areas/software-engineering-ai/) | Software Engineering & AI area indexed. Direct search blocked. Include ERP and supply chain solutions. |
| [Cognizant](https://careers.cognizant.com/us-en/jobs/) | US jobs indexed. Direct search blocked. Verify skills, delivery roles and actual remote locations. |
| [TCS](https://www.tcs.com/careers/united-states) | US hub indexed. Direct request blocked. Verify US experienced and graduate handoffs separately. |
| [Capgemini](https://careers.capgemini.com/search/) | SuccessFactors indicators. Check US engineering, ERP and consulting roles. |
| [EPAM Systems](https://careers.epam.com/en/jobs/united_states_of_america) | US search page loaded. Verify discipline and core skill filters against detail pages. |
| [World Wide Technology](https://www.wwt.com/help/job-openings) | WWT openings hub. Check direct company versus client placements and supply chain integration. |
| [Booz Allen Hamilton](https://www.boozallen.com/careers.html) | Careers hub indexed. Direct search TLS failure. Confirm current search link and eligibility labels. |
| [Leidos](https://careers.leidos.com/search-jobs) | Category and clearance controls. Check overlapping software and systems groups. |
| [SAIC](https://jobs.saic.com/jobs/18492891-senior-software-engineer) | Software role indexed. Direct search blocked. Verify clearance and location on details. |
| [Lockheed Martin](https://www.lockheedmartinjobs.com/search-jobs/Software) | Indexed software search. Generic search redirected to an error page. Resolve current destination before building. |
| [Mastercard](https://careers.mastercard.com/us/en/c/software-engineering-jobs/) | Indexed software category. Direct search denied access. Verify product, security and data groups. |

[AMD](https://careers.amd.com/careers-home/jobs/) is optional pending name clarification. Its indexed careers site is separate from ADM. Direct access failed during this check.

## Rollout and acceptance tests

1. **Pilot the seven sampled boards.** Compare source groups with a human-reviewed set of relevant, excluded and ambiguous jobs per employer. Include missing departments, state-only locations, reposts, closed roles and non-US remote listings. Test a software role serving Legal and a legal role serving engineers.
2. **Reuse shared collectors.** Start with Intel, Cisco, HP and Capital One for clear family labels. Check each tenant's live filter IDs, compare filtered and unfiltered samples, check application links and page boundaries, then add the remaining Workday boards, Dell and Palantir. Reuse [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) and [Lever](https://github.com/lever/postings-api) response contracts where available.
3. **Resolve the remaining sources.** Confirm employer links, access conditions and structured feeds. Use Playwright only for permitted rendered content. Record a blocked request, stale feed, malformed response and genuine zero results as separate outcomes. Do not bypass challenges.
4. **Release incrementally.** Run two dry comparisons per source. Check false positives and missed roles, stable IDs, duplication across brands, date handling and application links. Require passing regression, database and smoke checks via feature PR to dev and release PR to main. Keep AI off until extraction is separately validated.

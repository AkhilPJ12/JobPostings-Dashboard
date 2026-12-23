# Career source audit and scraper plan

December 22, 2026 · [26 registered integrations](../lib/modules/ingestion/registry.ts) plus American Airlines, which has an active company record only.

Start with Anthropic, Datavant, OpenAI and Amazon. Each returned useful structured labels. Use these four to test the [11 categories and 98 tags](job-fields/README.md) against real examples before adding more companies.

## What was checked

I inspected the configured public search URLs, compared them with the scraper code and sampled public listings or feeds where available. A **feed** result means the listing response contained records. **Page** means there was evidence from the public site or indexed employer pages. **Partial** indicates an unresolved access, rendering or configuration issue. These checks do not establish full pagination, working applications, or successful production writes. Some search services are undocumented and may change. No applications were submitted.

Use an employer's linked board or feed for each requisition. Keep the employer's application link. None of these integrations requires Glassdoor for discovery. A site can have a branded search page, a separate application system and multiple historical feeds. The links below identify sources to verify again during implementation.

## 1. Structured feeds

| Employer | Where the listings live | Evidence and proposed filter |
|---|---|---|
| [Anthropic](https://job-boards.greenhouse.io/anthropic) | [Greenhouse](https://boards-api.greenhouse.io/v1/boards/anthropic/jobs?content=true) | Feed. All 736 records had departments. Use all department labels and offices. Separate Applied AI, Security and infrastructure from Legal and Finance. Check mixed product and design groups. |
| [Datavant](https://www.datavant.com/about/careers/open-roles) | [Greenhouse datavant2](https://boards-api.greenhouse.io/v1/boards/datavant2/jobs?content=true) with branded detail pages | Feed. All 159 had departments. Prioritize Provider Engineering, Platform & Infrastructure Engineering, Security & IT and Tech Solutions/Data Science. Exclude clinical coding and records processing. |
| [OpenAI](https://openai.com/careers/search/) | [Ashby](https://api.ashbyhq.com/posting-api/job-board/openai) | Feed. All 891 records had department and team. Keep both, check listed status and secondary locations. Research and Applied AI span multiple roles. |
| [Amazon](https://amazon.jobs/en/search) | [Amazon search JSON](https://amazon.jobs/en/search.json?result_limit=5) | Feed. The configured query returned 100 rows including finance. Use job_category plus job_family. [Amazon's groups](https://www.amazon.jobs/content/teams/advertising) include mixed IT and operations. Check US locations per row. The HTML route redirected in this check. |
| [IBM](https://www.ibm.com/careers/search) | IBM careers search service | Feed. field_keyword_08 included Software Engineering, Sales, Consulting and Research. Keep engineering candidates and inspect consulting duties. |
| [JPMorgan Chase](https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs) | Oracle Recruiting Cloud | Feed. Found JobFamily Software Engineering and JobFunction Technology with Department empty. Use both fields. Recheck the previously reported redirects and date boundaries. |
| [Microsoft](https://apply.careers.microsoft.com/careers) | Microsoft branded Eightfold search | Feed. Position department available. Sample facets returned locations only. The script omits saved profession and employment filters. Test supported parameters against returned IDs before relying on them. |
| [Visa](https://corporate.visa.com/en/jobs/) | Redirected to [Workday](https://visa.wd5.myworkdayjobs.com/Visa) | Feed. **Prioritize repair.** Newest creation time in the old city-filtered response was April 23, 2026, with SmartRecruiters links. Workday had jobs posted today and Engineering & Technology, Product & Design and Data Science & Analytics groups. Validate US coverage and requisition IDs before switching. |

Counts are snapshots of entire board responses before geography, age and role filtering. They are not estimates of eligible jobs.

## 2. Shared Workday opportunities

| Employer | Source | Evidence and proposed filter |
|---|---|---|
| AT&T | [Workday](https://att.wd1.myworkdayjobs.com/ATTGeneral) | Feed. Saved selections include Information Technology, Big Data, Network, R&D, Marketing and Business Services. Review network and research duties. Remove broad marketing intake. |
| CarMax | [Workday](https://carmax.wd1.myworkdayjobs.com/External) | Feed. Saved Technology and Analyst Community selections returned credit risk and retail strategy. Inspect analyst duties. Test the missing Product family for product management. |
| CVS | [Workday](https://cvshealth.wd1.myworkdayjobs.com/CVS_Health_Careers) | Feed. Saved filters returned equipment operators, pickers and recruiting. Of 14 saved group IDs, 13 appeared in the sample. Start with Technology and Data and Analytics. Review mixed product and internship groups separately. |
| NVIDIA | [Workday](https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite) and [Eightfold](https://nvidia.eightfold.ai/careers) | Feed on Workday. Eightfold references Workday. The NVIDIA Workday request forwards location only. Prioritize Engineering, Research and IT. Check university and solutions roles. Deduplicate by requisition ID. |
| Salesforce | [Branded search](https://www.salesforce.com/company/careers/jobs/) and [Workday](https://salesforce.wd12.myworkdayjobs.com/External_Career_Site) | Feed. Original careers link redirected. Workday groups include Software Engineering, Product and Customer Success. Compare branded IDs and US locations before moving. Check solutions roles under sales. |
| Walmart | [Careers](https://careers.walmart.com/us/en/home) and [configured Workday](https://walmart.wd5.myworkdayjobs.com/WalmartExternal) | Partial. Search returned HTTP 500 with a maintenance link and listing request returned 422. [Branded software jobs exist](https://careers.walmart.com/us/en/jobs/R-2515751). Recheck the tenant and compare IDs before declaring a migration. |
| Accenture | [US careers](https://www.accenture.com/us-en/careers/jobsearch) with [Workday account link](https://accenture.wd103.myworkdayjobs.com/AccentureCareers/userHome) | Partial. Workday returned 429. Retain branded search until listing parity is verified. Separate technical consulting from nontechnical advisory roles. |

## 3. Employer pages and other platforms

| Employer | Search surface | Evidence and proposed filter |
|---|---|---|
| [Apple](https://jobs.apple.com/en-us/search) | Apple Jobs | Page. Teams and subteams include Hardware, Software and Services, and Legal. Check the saved team list against current options. |
| [Google](https://www.google.com/about/careers/applications/jobs/results/?hl=en-US) | Google Careers | Page. Skills, experience, job types and organizations. Use title and responsibilities for the domain. Experience is a seniority hint. |
| [Meta](https://www.metacareers.com/jobsearch/) | Meta Careers | Partial. Dynamic shell. Saved search covers North America. Verify current team labels in rendered results and check US locations independently. |
| [Deloitte](https://apply.deloitte.com/en_US/careers/SearchJobs/) | Deloitte US | Page. Business area, Business Group, Commercial or GPS, hire type and country. Check project and role text within consulting groups. |
| [Goldman Sachs](https://higher.gs.com/results) | Higher search | Partial. Saved JOB_FUNCTION includes software, security, systems, analytics and Research Analyst. Validate live function options and distinguish financial research. |
| [Texas Instruments](https://careers.ti.com/en/sites/CX/jobs) | Oracle Recruiting Cloud | Page. Saved category IDs need label verification. Include [software applications](https://careers.ti.com/en/sites/CX/job/25016807), embedded and hardware design. Check manufacturing roles individually. |
| [Intuit](https://jobs.intuit.com/) | Branded TalentBrew pages | Page. Job categories include Software Engineering, IT and Legal. Check whether product and data roles map to other groups. |
| [Staples](https://careers.staples.com/en/search-jobs) | TalentBrew pages with Oracle links | Page. Cards show category and job ID. Technology, E-Commerce & Data Science is mixed. Exclude retail operations and warehouse roles. |
| [Wells Fargo](https://www.wellsfargojobs.com/jobs) | Wells Fargo Jobs | Partial. Direct request returned 403. Indexed [career area filter](https://www.wellsfargojobs.com/en/jobs/?location=RHOME) is visible. Verify permitted access and application destination before changing the collector. |
| [Infosys](https://digitalcareers.infosys.com/infosys/global-careers) | Infosys digital careers | Page. US and graduate searches overlap. [Detail pages](https://digitalcareers.infosys.com/global-careers/company-job/description/reqid/155792BR) provide role context. Deduplicate by requisition and inspect specialization. |
| [Wipro](https://careers.wipro.com/viewalljobs/?locale=en_US) | SuccessFactors careers | Page. Category links include Applications and Cyber Security. Saved search filters only country. Verify US availability per category. |
| [American Airlines](https://jobs.aa.com/go/Information-Technology/2537400/) | SuccessFactors careers | Page. Dedicated IT landing page and [software roles](https://jobs.aa.com/job/Sr-Engineer%2C-IT-Software/89893-en_US/). First expansion candidate after Wipro. No registered scraper. |

## Decision rules and rollout

1. **Capture a baseline.** Save sanitized list and detail fixtures for the four pilot employers. Compare filtered and unfiltered samples by requisition ID for the same US locations and 14-day window. Preserve the original category, family and team labels separately from the dashboard classification.
2. **Filter by the work performed.** Use employer filters where reliable. Review ambiguous or missing labels using title and responsibilities. Assign one primary category and one or more supported domain tags. Hold uncertain records outside public results for review. Avoid title substring bans. Keep AI enrichment off.
3. **Test the tricky cases below.** Add one positive, one negative and one ambiguous case per source. Track exclusions by reason and sample rejected jobs to catch missed roles. Verify location, first-seen fallback, deadlines, duplicates, pagination and application links. A blocked, malformed or stale feed needs a distinct status from a healthy empty search.
4. **Repair and reuse.** Verify Visa and Walmart first. Then validate Workday family IDs per tenant, with alerts for disappearing labels. Use one primary feed per employer and Playwright only where rendered content is necessary and permitted. Compare IDs before enabling any fallback. Avoid running both collectors against the same jobs by default.
5. **Expand after validation.** Run two read-only comparisons, review disagreements and test in staging before enabling writes through the protected PR workflow. Finish remaining employers, add American Airlines, then expand toward 100 in groups sharing a platform.

| Observed posting | Expected outcome |
|---|---|
| [OpenAI full-stack engineer for Legal](https://jobs.ashbyhq.com/openai/fcb0ed1a-9329-4e8f-8aab-92bb626d8141) | Keep under Software Engineering with Full-stack. |
| [Anthropic commercial counsel supporting engineering](https://job-boards.greenhouse.io/anthropic/jobs/5517985008) | Exclude legal practice. |
| [Datavant medical coder](https://www.datavant.com/about/careers/open-roles/job?gh_jid=5409408008) | Exclude medical coding. |
| [Datavant ML platform engineer](https://www.datavant.com/about/careers/open-roles/job?gh_jid=5481046008) | Keep the technical role. Confirm AI & Machine Learning versus Cloud & Infrastructure from duties. |

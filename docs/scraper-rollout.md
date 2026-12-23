# Scraper rollout, December 23, 2026 UTC

The [registry](../lib/modules/ingestion/registry.ts) controls scheduled work. The [migration](../scripts/sql/2026-12-23-domain-routing.sql) adds 36 company rows only when absent. Of those additions, six have scheduled collectors and 30 remain inactive. American Airlines was already configured and still lacks a scheduled collector. Keep AI enrichment disabled until the provider smoke test succeeds and extraction quality is checked.

## Read-only verification

| Check | Result | Interpretation |
|---|---|---|
| Replay on 6,638 active postings | 2,302 selected, including 135 supply chain | A routing count, not precision or recall. Existing rows were not modified during this check. |
| SpaceX, Anduril, Databricks | 122, 175, 9 selected | Two live Greenhouse reads. Checked employer office signals, date, titles and descriptions. |
| Snowflake | 11 selected | Two live Ashby reads. Uses primary country. |
| Palantir | 165 selected | Two live Lever reads. Publication date missing. First-seen is tracked independently and these jobs can be older than 14 days. |
| Dell | 240 rows examined, 33 details selected | Two empty first-page samples. Full Oracle pagination returned US matches. |
| Workday | 11 saved employer list/detail pairs replayed, seven included | The live check hit an incomplete response and rate limits. Stop on throttling. Keep new tenants out of scheduled writes until live pagination works. |
| Rendered search checks | 20 employers tested, seven showed job links | Oracle, Mastercard and Qualcomm supplied structured details in the second pass. TikTok, ByteDance, Capgemini and Leidos need site-specific detail checks. All require pagination and US verification. |
| Remaining rendered pages | Eight HTTP 403 responses and five without verified links | Tesla, ServiceNow, ADP, SAP, Cognizant, TCS, SAIC and American Airlines denied access. Review official alternatives. ADM, EPAM, WWT, Booz Allen Hamilton and Lockheed Martin need verified links. |
| AI | HTTP 402 on a synthetic job | No enrichment published. Verify provider account and model access before enabling the scheduled worker. |

Run `pnpm exec tsx scripts/board-sample.ts SpaceX Snowflake Dell` for a read-only sample. For paginated sources the sample checks only the first page. Run `pnpm exec tsx scripts/check-careers.ts Oracle Qualcomm Mastercard` for an opt-in Playwright detail check. Without employer arguments each command checks its respective catalog. A failed sample is visible through a nonzero exit code.

## Release checks and limits

- Apply the SQL migration after the previous job profile migration. The trigger publishes classification and seniority for new source versions and accepts only matching AI result versions. The public detail function is `get_public_job_profile`. Older unclassified records can remain visible until they age out. Published profiles are separate from existing dashboard search facets.
- The existing scheduled workflow runs the registry twice daily. Review partial runs independently. Google can still have undated listings, and browser time budgets can truncate deep pagination. Meta, Salesforce, Walmart and Visa need working feeds before a clean scheduled cycle can be claimed.
- The CI coverage rule covers the nine listed modules in jest.config.js at 100% for all four metrics. Project totals include legacy scrapers, frontend, backend and scripts. Individual entrypoint and runtime tests cover every scheduled source. A mocked browser launch failure verifies failure propagation, not live extraction.
- For new sources, validate route, date, employer ID, location and detail URL on two samples. Compare with the official search, review rejections and check duplicate IDs. Enable the source and company together through a feature PR after confirming complete pagination. Never use a failed listing response as proof that jobs closed.

## First production verification

All six new collectors wrote 515 unique jobs. Every job had a current tagged profile and appeared in public search. Manual review then found HR, plant labor and finance roles where an incidental phrase in a description or team name had triggered classification. The follow-up rules require an explicit specialty for narrow titles and allow description inference for generic roles such as Consultant or Analyst. Preserve direct matches for RFIC, enterprise systems, sourcing, semiconductor design and network roles. Apply corrections only to the reviewed batch with a matching ID and source hash.

A slower Workday check with explicit US English and JSON headers read Visa, Micron and Intel, then encountered HTTP 429 on Broadcom. Keep these candidates in sample mode. A successful page is insufficient evidence of complete collection.

// Read-only candidates. A link discovery check cannot certify pagination or eligibility.
export const discovery = {
  Tesla: 'www.tesla.com/careers/search',
  TikTok: 'lifeattiktok.com/search/',
  ByteDance: 'joinbytedance.com/search',
  Oracle: 'careers.oracle.com/en/sites/jobsearch/jobs?location=US',
  Qualcomm: 'careers.qualcomm.com/careers',
  ADM: 'www.adm.com/en-us/culture-and-careers/join-team-adm/',
  ServiceNow: 'careers.servicenow.com/jobs/',
  ADP: 'jobs.adp.com/en/locations/north-america/united-states/',
  SAP: 'jobs.sap.com/en/job-areas/software-engineering-ai/',
  Cognizant: 'careers.cognizant.com/us-en/jobs/',
  TCS: 'www.tcs.com/careers/united-states',
  Capgemini: 'careers.capgemini.com/search/',
  'EPAM Systems': 'careers.epam.com/en/jobs/united_states_of_america',
  'World Wide Technology': 'www.wwt.com/help/job-openings',
  'Booz Allen Hamilton': 'www.boozallen.com/careers.html',
  Leidos: 'careers.leidos.com/search-jobs',
  SAIC: 'jobs.saic.com/search/jobs',
  'Lockheed Martin': 'www.lockheedmartinjobs.com/search-jobs/Software',
  Mastercard: 'careers.mastercard.com/us/en/search-results',
  'American Airlines': 'jobs.aa.com/go/Information-Technology/2537400/',
}

export function postingLinks(host: string, hrefs: string[]) {
  return [
    ...new Set(
      hrefs.filter((href) => {
        const u = new URL(href)
        return (
          u.protocol === 'https:' &&
          u.host === host &&
          /\/(?:jobs?|search|positions?|jobdetail|opportunities)\/(?:[^/]+\/)*[^/]*\d{4,}/i.test(u.pathname)
        )
      }),
    ),
  ]
}

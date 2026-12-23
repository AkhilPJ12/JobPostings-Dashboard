export const boards = {
  SpaceX: 'greenhouse/spacex',
  'Anduril Industries': 'greenhouse/andurilindustries',
  Databricks: 'greenhouse/databricks',
  Snowflake: 'ashby/snowflake',
  Palantir: 'lever/palantir',
  Dell: 'oracle/enterpriseplatform.dell.com/careers',
  'Micron Technology': 'workday/micron.wd1/External',
  Intel: 'workday/intel.wd1/External',
  Broadcom: 'workday/broadcom.wd1/External_Career',
  'Cisco Systems': 'workday/cisco.wd5/Cisco_Careers',
  'HP Inc.': 'workday/hp.wd5/ExternalCareerSite',
  Workday: 'workday/workday.wd5/Workday',
  Adobe: 'workday/adobe.wd5/external_experienced',
  'Palo Alto Networks': 'workday/paloaltonetworks.wd5/panwexternalcareers',
  CrowdStrike: 'workday/crowdstrike.wd5/crowdstrikecareers',
  'General Dynamics Information Technology': 'workday/gdit.wd5/External_Career_Site',
  'Capital One': 'workday/capitalone.wd12/Capital_One',
  Visa: 'workday/visa.wd5/Visa',
  Salesforce: 'workday/salesforce.wd12/External_Career_Site',
  CarMax: 'workday/carmax.wd1/External',
} as const
export type BoardName = keyof typeof boards

export function boardUrl(name: BoardName) {
  const [kind, host, site] = boards[name].split('/')
  switch (kind) {
    case 'greenhouse':
      return 'https://job-boards.greenhouse.io/' + host
    case 'ashby':
      return 'https://jobs.ashbyhq.com/' + host
    case 'lever':
      return 'https://jobs.lever.co/' + host
    case 'oracle':
      return 'https://' + host + '/hcmUI/CandidateExperience/en/sites/' + site
    default:
      return 'https://' + host + '.myworkdayjobs.com/' + site
  }
}

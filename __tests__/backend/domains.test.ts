import { routeRole, roleLevel } from '@/lib/modules/ingestion/domains'
import { discovery, postingLinks } from '@/lib/modules/ingestion/discovery'
import taxonomy from '@/docs/job-fields/taxonomy.json'

it.each([
  ['Product Management', '2027 New Grad Product Manager', 'AI Product Manager'],
  [
    'Software Engineering',
    'Full Stack Software Engineer (CI/CD)',
    'Software Engineer, Legal',
    'Backend developer',
    'Mobile Engineer',
  ],
  [
    'Supply Chain',
    'Supply Chain Manager II',
    'Strategic Sourcing Manager – ASICs',
    'Demand Planner',
    'Logistics Analyst',
    'Procurement Manager',
    'Supply Chain Analyst',
  ],
  [
    'AI & Machine Learning',
    'AI Engineer',
    'Computer Vision Engineer',
    'Machine Learning Engineer',
    'AI Engineer, GenAI',
    'MLOps Developer',
  ],
  ['Data & Analytics', 'Data Scientist', 'Data Engineer', 'Data Lake, Data Engineer'],
  ['IT & Business Systems', 'SAP Supply Chain Consultant', 'Help Desk Analyst'],
  ['Hardware & Embedded', 'ASIC Engineer', 'Firmware Engineer'],
  ['Cloud & Infrastructure', 'SRE', 'Cloud Engineer'],
  ['Cybersecurity', 'Security Engineer', 'Cybersecurity Analyst'],
  ['Quality Engineering', 'QA Engineer', 'Software Test Engineer'],
  ['Solutions Engineering', 'Solutions Architect', 'Forward Deployed Engineer'],
  ['Design & UX', 'UX Researcher', 'Product Designer'],
])('%s matches controlled domains and tags', (category, ...titles) => {
  for (const title of titles) {
    const result = routeRole(title)
    expect(result?.category).toBe(category)
    expect(result?.tags.length).toBeGreaterThan(0)
    expect(Object.values(taxonomy).flat()).toEqual(expect.arrayContaining(result!.tags))
  }
})
it.each([
  '',
  'Senior Counsel, AI Product',
  'Commercial Counsel, Forward Deployed Engineering',
  'Inpatient Medical Coder',
  'Infrastructure Supply Chain Accounting',
  'Equipment Operator',
  'Clinic Nurse',
  'Recruiter, Software',
  'Marketing Director',
  'Warehouse Associate',
  'Security Guard',
  'Analyst',
])('does not publish %s', (title) => {
  expect(routeRole(title)).toBeNull()
})
it('resolves broad titles only with support from role duties', () => {
  expect(routeRole('Consultant', 'Finance', 'You will build software for a bank')?.category).toBe(
    'Software Engineering',
  )
  expect(routeRole('Analyst', 'Supply Chain', 'Responsibilities: forecast demand')?.category).toBe(
    'Supply Chain',
  )
  expect(routeRole('Engineer', 'Other', 'Responsibilities: design systems')).toBeNull()
  expect(routeRole('Senior, Front End Developer')?.tags).toEqual(['Front-end'])
})
it.each([
  ['Intern', '', 'Intern'],
  ['New Grad', '', 'New Grad / Entry'],
  ['Vice President', '', 'Executive'],
  ['Head of Software', '', 'Director / Head'],
  ['Engineering Manager', 'Manage a team of five', 'Manager'],
  ['Principal Engineer', '', 'Staff / Principal'],
  ['Sr. Engineer', '', 'Senior'],
  ['Product Manager', '', ''],
  ['Engineer', 'Minimum of 0 years of experience', 'New Grad / Entry'],
  ['Engineer', 'At least 3 years of experience', 'Mid-level'],
  ['Engineer', 'Minimum 4 years of professional experience', 'Upper Mid-level'],
  ['Engineer', 'Minimum of 10 years of experience', 'Senior'],
  ['Engineer', 'Minimum of 5 years of experience or a master degree', ''],
])('assigns level for %s %s', (title, description, expected) =>
  expect(roleLevel(title, description)).toBe(expected),
)
it.each(Object.entries(discovery))('%s discovery retains unique employer job links only', (_, address) => {
  const host = new URL('https://' + address).host
  const link = 'https://' + host + '/job/example/12345'
  expect(
    postingLinks(host, [
      link,
      link,
      'https://example.org/job/12345',
      'http://' + host + '/job/12345',
      'https://' + address,
    ]),
  ).toEqual([link])
})
it('requires machine learning evidence for broad science roles', () => {
  expect(routeRole('Applied Scientist', '', 'Design neural networks')?.category).toBe('AI & Machine Learning')
  expect(routeRole('Applied Scientist', '', 'Synthesize organic compounds')).toBeNull()
})

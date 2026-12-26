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

it.each([
  'Human Resources Business Partner (Supply Chain)',
  'Prefabrication Technician (Starship Launch Hardware)',
  'Senior Analyst, Financial Reporting',
  'Acoustics Engineer',
  'Propulsion Technician',
  'Integration Technician (Dragon Operations)',
])('does not promote incidental keywords on %s', title => {
  expect(routeRole(title, 'Engineering', 'You will support and build software, hardware and systems.')).toBeNull()
})
it.each([
  ['Senior C++ Engineer, High-Performance Systems', 'Software Engineering'],
  ['Senior Kubernetes Engineer', 'Cloud & Infrastructure'],
  ['Senior DevSecOps Engineer', 'Cybersecurity'],
  ['Avionics Engineer', 'Hardware & Embedded'],
  ['SiteOps Technician', 'Cloud & Infrastructure'],
  ['Material Flow Engineer', 'Supply Chain'],
])('retains explicit specialty for %s', (title, category) => {
  expect(routeRole(title)?.category).toBe(category)
})
it.each([
  ['Sr. High-Speed Electro-Optical IC Engineer (RFIC Engineering)', 'Hardware & Embedded'],
  ['Full Stack Analyst, Marketing', 'Data & Analytics'],
  ['GNC Engineer', 'Hardware & Embedded'],
  ['Carrier Relations Engineer', 'Supply Chain'],
  ['BOM Analyst', 'Supply Chain'],
  ['Senior Supplier Quality Engineer', 'Supply Chain'],
  ['Digital Tools Engineer, Manufacturing (WMS)', 'IT & Business Systems'],
  ['OT Technician (Operational Technology)', 'IT & Business Systems'],
  ['Founding Engineer (Staff level), Stealth AI Product', 'Software Engineering'],
])('keeps relevant domain titles after reviewing live exclusions for %s', (title, category) => {
  expect(routeRole(title)?.category).toBe(category)
})

it('uses the department for ambiguous client engineering and compliance roles', () => {
  expect(routeRole('Compliance Analyst', 'Information Security')?.category).toBe('Cybersecurity')
  expect(routeRole('Compliance Analyst', 'Legal')).toBeNull()
  expect(routeRole('Account Engineer', 'Solution Engineering')?.category).toBe('Solutions Engineering')
  expect(routeRole('Full Stack Analyst, Marketing')?.tags).not.toContain('Full-stack')
})

it.each([
  ['Applied AI Architect, Healthcare & Life Sciences', 'AI & Machine Learning'],
  ['AI/ML Lead', 'AI & Machine Learning'],
  ['Oracle Cloud HCM Functional Lead', 'IT & Business Systems'],
  ['Workday Integrations Engineer', 'IT & Business Systems'],
  ['Technology Support Specialist', 'IT & Business Systems'],
  ['Program Manager, Security GRC', 'Cybersecurity'],
  ['Product Operations Manager, Safeguards', 'Product Management'],
  ['HR Business Advisor - Global Technology, Data, Product', undefined],
  ['Commercial Counsel, Applied AI', undefined],
])('routes reviewed live title %s', (title, expected) => {
  expect(routeRole(title)?.category).toBe(expected)
})
it('checks the discipline for engineering managers', () => {
  expect(routeRole('Engineering Manager', '', 'Lead software engineers')?.category).toBe('Software Engineering')
  expect(routeRole('Engineering Manager', '', 'Manage refinery equipment')).toBeNull()
})

it('keeps infrastructure program management and specialized engineering roles', () => {
  expect(routeRole('Principal Technical Program Manager - AWS EC2')?.category).toBe('Product Management')
  expect(routeRole('Technical Program Manager', '', 'Own software delivery')?.category).toBe('Product Management')
  expect(routeRole('Technical Program Manager, Construction')).toBeNull()
  expect(routeRole('System Development Engineer I')?.category).toBe('Software Engineering')
  expect(routeRole('Network Development Engineer')?.category).toBe('Cloud & Infrastructure')
  expect(routeRole('AI Security Engineer')?.category).toBe('Cybersecurity')
  expect(routeRole('Principal Accounting Manager, AWS Infrastructure & Supply Chain')).toBeNull()
})

it.each([
  ['Systems Engineer', 'Cloud & Infrastructure'],
  ['Senior Linux Systems Engineer', 'Cloud & Infrastructure'],
  ['Data Center Engineering Operations Technician', 'Cloud & Infrastructure'],
  ['Member of Technical Staff', 'Software Engineering'],
  ['Kernel Engineer', 'Software Engineering'],
  ['Enterprise Architect', 'Software Engineering'],
  ['Security Researcher', 'Cybersecurity'],
  ['Threat Intelligence Analyst', 'Cybersecurity'],
  ['Senior Physical Design Engineer', 'Hardware & Embedded'],
  ['RF Engineer', 'Hardware & Embedded'],
  ['Controls Engineer', 'Hardware & Embedded'],
  ['AI Architect', 'AI & Machine Learning'],
  ['Quantitative Researcher', 'Data & Analytics'],
  ['Senior Business Analyst', 'Data & Analytics'],
  ['Solutions Consultant', 'Solutions Engineering'],
  ['Technical Account Manager', 'Solutions Engineering'],
  ['Integration Engineer', 'Solutions Engineering'],
])('keeps the common technical title %s', (title, category) => {
  expect(routeRole(title)?.category).toBe(category)
})

it.each(['Program Manager, AI Consultant Network', 'Construction Manager', 'Mechanical Engineer', 'Structural Engineer',
  'Business Development, AI Architect Programs', 'HR Generalist', 'Recruiting Coordinator', 'Legal Counsel', 'Financial Analyst',
  'Policy Analyst', 'Store Associate'])('still leaves out %s', title => {
  expect(routeRole(title)).toBeNull()
})

it('reads the team from an engineering manager posting', () => {
  expect(routeRole('Engineering Manager', '', 'Lead distributed systems teams')?.category).toBe('Software Engineering')
})

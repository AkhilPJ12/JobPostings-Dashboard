import { employmentType, statedFacts } from '@/lib/modules/ingestion/facts'
import { prepareJobForAiUpsert } from '@/lib/modules/ingestion/source-payload'

const visa = (text: string) => statedFacts('Engineer', text).h1b_sponsorship
const clearance = (text: string, title = 'Engineer') => statedFacts(title, text).security_clearance
const type = (text: string, title = 'Engineer') => statedFacts(title, text).employment_type

// The wording below comes from live postings.
describe('facts stated in a posting', () => {
  it.each([
    ['Visa sponsorship:&nbsp;We do sponsor visas! However, we aren\'t able to successfully sponsor visas for every role and every candidate.', 'Yes'],
    ['Visa sponsorship is available for this role.', 'Yes'],
    ['This job is not eligible for employment sponsorship.Datavant is committed to a work environment free from discrimination.', 'No'],
    ['Applicants for employment in the US must have work authorization that does not now or in the future require sponsorship of a visa.', 'No'],
    ['Must be legally authorized to work in the United States without the need for employer sponsorship, now or in the future\nLimited immigration sponsorship may be available.', 'No'],
    ['We will not hire any applicants for this position who require employer sponsorship now or in the future.', 'No'],
    ['US citizenship is required.', 'No'],
    ['This position requires that the candidate selected be a U.S. Citizen and obtain a clearance.', 'No'],
    ['Applicant must be a (i) U.S. citizen or national, (ii) U.S. lawful, permanent resident.', null],
    ['Candidates must be a US citizen or national, US permanent resident, or refugee.', null],
    ['Will you now or in the future require visa sponsorship?', null],
    ['Limited immigration sponsorship may be available.', null],
    ['Act as executive sponsor on complex opportunities. We offer sponsorship of local events.', null],
    ['We will not sponsor a security clearance.', null],
    ['We offer visa sponsorship. Visa sponsorship is not available for this role.', null],
    ['', null],
  ])('reads visa sponsorship from %s', (text, expected) => expect(visa(text)).toBe(expected))

  it.each([
    ['Eligible to obtain and maintain an active U.S. Secret security clearance', 'Yes'],
    ['Active US Secret security clearance (non-negotiable must currently hold - preferred TS/SCI clearance)', 'Yes'],
    ['Must be able to obtain and maintain the required clearance for this role', 'Yes'],
    ['Active Public Trust or higher clearance;', 'Yes'],
    ['No security clearance is required.', 'No'],
    ['A security clearance is not required.', 'No'],
    ['Security Clearance:\nNot applicable', null],
    ['An active TS/SCI clearance is a plus.', null],
    ['Preferred Qualifications\nActive Secret clearance', null],
    ['Preferred Qualifications\nPython\nBasic Requirements\nActive Secret clearance', 'Yes'],
    ['Do you hold an active security clearance?', null],
    ['Manage clearance items and customs clearance.', null],
    ['Our platform team has long supported government customers whose own analysts work in top secret facilities around the world.', null],
    ['No security clearance is required. Must hold an active Secret clearance.', null],
  ])('reads clearance from %s', (text, expected) => expect(clearance(text)).toBe(expected))
  it('reads a clearance from the title', () => expect(clearance('', 'Program Engineer (Top Secret)')).toBe('Yes'))

  it.each([
    ['Full time\nBuild software', 'Full-time'],
    ['Full Time: Monday to Friday', 'Full-time'],
    ['This is a full-time onsite role based in Dallas.', 'Full-time'],
    ['Employment type: Part-time', 'Part-time'],
    ['This is a 6 month contract position.', 'Contract'],
    ['Top-tier benefits for full-time employees. Two years of full-time experience.', null],
    ['Staples offers both Full-Time and Part-Time benefits.', null],
    ['Job type: Full-time\nPart time', null],
  ])('reads job type from %s', (text, expected) => expect(type(text)).toBe(expected))
  it.each([
    ['Software Intern - Summer 2027', 'Internship'],
    ['TECHNICAL LEAD L1(CONTRACT)', 'Contract'],
    ['Inventory Control Full Time 2nd Shift', 'Full-time'],
    ['Internal Tools Engineer', null],
    ['Contract Security Lead', null],
  ])('reads job type from the title %s', (title, expected) => expect(type('', title)).toBe(expected))

  it.each([
    ['FullTime', 'Full-time'], ['full-time', 'Full-time'], ['Regular Full time', 'Full-time'], ['PartTime', 'Part-time'],
    ['Intern', 'Internship'], ['Temporary', 'Contract'], ['Full time / Part time', null], ['Regular', null], [undefined, null],
  ])('maps the feed label %s', (label, expected) => expect(employmentType(label)).toBe(expected))
})

describe('stored facts', () => {
  const job = { company_id: 1, external_job_id: 'a', title: 'Engineer', location: null, location_type: null,
    department: null, employment_type: null, posted_date: '2026-12-01', description: 'We do sponsor visas!', summary: null,
    required_qualifications: [], preferred_qualifications: [], pay_range: null, security_clearance: null,
    h1b_sponsorship: null, job_url: 'https://example.com', is_active: true }
  it('marks feed values and statements separately, without changing the source version', () => {
    const plain = prepareJobForAiUpsert({ ...job, sourceHints: { employmentType: 'FullTime' },
      structuredSourceFields: { required_qualifications: ['Must hold an active Secret clearance'] } })
    expect(plain).toMatchObject({ employment_type: 'Full-time', h1b_sponsorship: 'Yes', security_clearance: 'Yes',
      source_field_provenance: { employment_type: 'structured', h1b_sponsorship: 'text', security_clearance: 'text' } })
    expect(JSON.stringify(plain.raw_job_payload)).not.toContain('h1b')
  })
  it('keeps an internship that the feed calls full time', () => {
    expect(prepareJobForAiUpsert({ ...job, title: 'Software Intern', sourceHints: { employmentType: 'Full time' } })
      .employment_type).toBe('Internship')
  })
})

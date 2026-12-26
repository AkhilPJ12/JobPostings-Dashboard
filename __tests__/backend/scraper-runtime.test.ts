import { SOURCES } from '@/lib/modules/ingestion/registry'
import { validateEvidence, OllamaExtractionSchema } from '@/lib/modules/enrichment/ollama'

const mockWrite = jest.fn().mockResolvedValue(1)
const mockFetch = jest.fn()
const mockLaunch = jest.fn().mockRejectedValue(new Error('Browser unavailable'))
let mockRun: () => Promise<void>
const careersUrl = 'https://amazon.jobs/en/search?cities=Austin'
const mockCompany = { id: 17, name: 'Test', careers_url: 'https://amazon.jobs/en/search?cities=Austin' }
jest.mock('@/lib/modules/ingestion/browser', () => ({ navigateSource: async () => {} }))
jest.mock('playwright', () => ({ chromium: { launch: mockLaunch } }))
jest.mock('@/lib/modules/ingestion/http', () => ({ fetchSource: mockFetch,
  SourceBlockedError: class extends Error {} }))
jest.mock('@/scripts/scraper-utils', () => ({
  ...jest.requireActual('@/scripts/scraper-utils'),
  withScraperRun: (_: string, fn: typeof mockRun) => {
    mockRun = fn
    return Promise.resolve()
  },
  getCompany: async () => mockCompany,
  getCompanyJobCount: async () => 1,
  upsertJobsBatch: mockWrite,
  launchBrowser: mockLaunch,
  sleep: async () => {},
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: mockCompany }), eq: async () => ({ count: 1 }) }),
      }),
    }),
  },
}))
const today = new Date().toISOString().slice(0, 10)
const title = 'Software Engineer'
const description = 'Build backend services with TypeScript.'
const url = 'https://example.org/job?jobId=123'
const gh = {
  jobs: [
    {
      id: 123,
      title,
      first_published: today,
      content: description,
      location: { name: 'Austin, TX' },
      offices: [{ name: 'Austin, TX' }],
      departments: [{ name: 'Engineering' }],
      absolute_url: url,
    },
  ],
}
const responses: Record<string, unknown> = {
  Amazon: {
    hits: 1,
    jobs: [
      {
        id_icims: '123',
        title,
        description,
        country_code: 'USA',
        job_path: '/jobs/123',
        posted_date: today,
        location: 'Austin, TX',
        basic_qualifications: 'TypeScript',
        preferred_qualifications: 'SQL',
      },
    ],
  },
  IBM: {
    hits: {
      hits: [{ _source: { title, description, url, field_keyword_19: 'Austin, TX' }, sort: [Date.now()] }],
    },
  },
  'JPMorgan Chase': {
    items: [
      {
        requisitionList: [
          {
            Id: '123',
            Title: title,
            PostedDate: today,
            PrimaryLocation: 'Austin, TX',
            ExternalResponsibilitiesStr: description,
          },
        ],
      },
    ],
  },
  Anthropic: gh,
  Datavant: gh,
  OpenAI: {
    jobs: [
      {
        id: '123',
        title,
        location: 'Austin, TX',
        publishedAt: today,
        descriptionPlain: description,
        jobUrl: url,
      },
    ],
  },
}
beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'log').mockImplementation(() => {})
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())
it.each(SOURCES.filter((s) => s.script !== 'scrape-board-jobs.ts'))(
  '$name executes against an isolated source boundary',
  async (source) => {
    const args = process.argv
    try {
      process.argv = ['node', source.script, ...(source.args || [])]
      jest.isolateModules(() => require('../../scripts/' + source.script))
      if (source.script === 'scrape-workday-jobs.ts') {
        mockCompany.careers_url = 'https://test.wd5.myworkdayjobs.com/External'
        mockFetch.mockResolvedValueOnce(new Response(null, { status: 503 }))
        await expect(mockRun()).rejects.toThrow('Workday HTTP 503')
        expect(mockFetch).toHaveBeenCalledTimes(1)
        expect(mockWrite).not.toHaveBeenCalled()
      } else if (source.kind === 'browser') {
        await expect(mockRun()).rejects.toThrow('Browser unavailable')
        expect(mockLaunch).toHaveBeenCalled()
        expect(mockWrite).not.toHaveBeenCalled()
      } else {
        mockFetch.mockResolvedValueOnce({ ok: true, json: async () => responses[source.name] })
        await mockRun()
        expect(mockWrite.mock.calls.flatMap((call) => call[0])).toContainEqual(
          expect.objectContaining({
            title,
            company_id: 17,
            posted_date: today,
            description: expect.stringContaining('TypeScript'),
            job_url: expect.stringMatching(/^https:/),
          }),
        )
      }
    } finally {
      process.argv = args
      mockCompany.careers_url = careersUrl
    }
  },
)

describe('Workday sites', () => {
  const run = async (name: string, ...answers: unknown[]) => {
    const args = process.argv
    process.argv = ['node', 'scrape-workday-jobs.ts', name]
    mockCompany.careers_url = 'https://test.wd5.myworkdayjobs.com/en-US/External?timeType=full&jobFamilyGroup=a&jobFamilyGroup=b'
    mockFetch.mockReset()
    for (const answer of answers) mockFetch.mockResolvedValueOnce(answer instanceof Response ? answer : Response.json(answer))
    try {
      jest.isolateModules(() => require('../../scripts/scrape-workday-jobs'))
      await mockRun()
    } finally {
      process.argv = args
      mockCompany.careers_url = careersUrl
    }
  }
  const saved = () => mockWrite.mock.calls.flatMap(([jobs]) => jobs)
  const row = (id: string, extra = {}) => ({ title, externalPath: '/job/x/Role_' + id, locationsText: '6 Locations',
    postedOn: 'Posted Today', bulletFields: [id], ...extra })
  const detail = (extra = {}) => ({ jobPostingInfo: { title, jobDescription: description, startDate: today,
    location: 'US, TX, Austin', country: { descriptor: 'United States of America' }, timeType: 'Full time',
    remoteType: 'On-Site', ...extra } })

  it('applies the filters from the career URL and reads jobs listed by a location count', async () => {
    await run('Nvidia', { total: 1, jobPostings: [row('JR1')] }, detail())
    const [address, init] = mockFetch.mock.calls[0]
    expect(address).toBe('https://test.wd5.myworkdayjobs.com/wday/cxs/test/External/jobs')
    expect(JSON.parse(init.body).appliedFacets).toEqual({ timeType: ['full'], jobFamilyGroup: ['a', 'b'] })
    expect(saved()).toEqual([expect.objectContaining({ external_job_id: 'nvidia_JR1', posted_date: today,
      sourceHints: { employmentType: 'Full time' }, structuredSourceFields: { location_type: 'Onsite' },
      job_url: 'https://test.wd5.myworkdayjobs.com/en-US/External/job/x/Role_JR1' })])
  })

  it('skips old, foreign, unrelated and repeated postings', async () => {
    await run('AT&T', { total: 6, jobPostings: [row('1', { postedOn: 'Posted 30+ Days Ago' }),
      row('2', { title: 'Store Associate' }), row('3', { locationsText: 'Bangalore, India' }), row('4'), row('4'), row('5')] },
    detail({ country: { descriptor: 'India' } }), detail({ startDate: '2000-01-01' }))
    expect(mockFetch).toHaveBeenCalledTimes(3)
    expect(saved()).toEqual([])
  })

  it('keeps saved pages when the site fails later', async () => {
    const first = { total: 21, jobPostings: [row('1'), ...Array.from({ length: 19 }, (_, i) =>
      row('x' + i, { title: 'Store Associate' }))] }
    await expect(run('Walmart', first, detail(), new Response('<html>Maintenance</html>'))).rejects.toThrow('unavailable')
    expect(saved()).toHaveLength(1)
  })

  it('opens the CVS page only when the API gives no location', async () => {
    const close = jest.fn()
    mockLaunch.mockResolvedValueOnce({ close, newPage: async () => ({ close: async () => {}, waitForFunction: async () => {},
      locator: () => ({ innerText: async () => title + '\nJob ID: R12\nLocation:\nAustin, Texas, United States\nDescription\n' }) }) })
    await run('CVS', { total: 1, jobPostings: [row('R12')] }, detail({ location: '6 Locations' }))
    expect(saved()[0].location).toBe('Austin, Texas, United States')
    expect(close).toHaveBeenCalled()
  })
})
it('publishes only source-backed conditions and qualification groups', () => {
  const fact = { value: null, evidence: null }
  const quote = (value: string) => ({ value, evidence: value })
  const source = {
    description:
      'TS/SCI preferred. US citizen required. Build systems. BS or equivalent. Travel 10%. Relocation available.',
  }
  const data = OllamaExtractionSchema.parse({
    summary: null,
    summaryEvidence: [],
    requiredQualifications: [],
    preferredQualifications: [],
    department: fact,
    payRange: fact,
    locationType: fact,
    employmentType: fact,
    h1bSponsorship: fact,
    securityClearance: fact,
    securityLevel: quote('TS/SCI preferred'),
    citizenship: quote('US citizen required'),
    travel: quote('Travel 10%'),
    relocation: quote('Relocation unavailable'),
    education: [quote('BS or equivalent')],
    responsibilities: [quote('Build systems'), quote('Run payroll')],
    unspecifiedQualifications: [],
  })
  const accepted = validateEvidence(data, source)
  expect(accepted).toMatchObject({
    securityLevel: 'TS/SCI preferred',
    citizenship: 'US citizen required',
    travel: 'Travel 10%',
    education: ['BS or equivalent'],
    responsibilities: ['Build systems'],
    unspecifiedQualifications: [],
  })
  expect(accepted.relocation).toBeUndefined()
})

it('checks Meta detail dates across pages and ignores outdated listings and off-site links', async () => {
  jest.isolateModules(() => require('../../scripts/scrape-meta-jobs'))
  const cards = [
    [{ title, url: 'https://www.metacareers.com/profile/job_details/123' },
     { title, url: 'https://example.org/profile/job_details/123' }],
    [{ title, url: 'https://www.metacareers.com/profile/job_details/456' }],
  ]
  let index = 0
  const page = {
    locator: () => ({
      first: () => ({ waitFor: async () => {} }),
      evaluateAll: async () => cards[index],
      innerText: async () => 'Page ' + (index + 1) + ' of 2',
    }),
    getByLabel: () => ({ click: async () => { index++ } }),
    waitForFunction: async () => {},
  }
  mockLaunch.mockResolvedValueOnce({ newPage: async () => page, close: async () => {} })
  for (const datePosted of ['2000-01-01', today]) {
    const job = { '@type': 'JobPosting', title, datePosted, description,
      jobLocation: { address: { addressLocality: 'Austin', addressCountry: 'US' } } }
    mockFetch.mockResolvedValueOnce({ok: true, text: async () =>
      `<script type="application/ld+json">${JSON.stringify(job)}</script>`})
  }
  await mockRun()
  expect(mockFetch).toHaveBeenCalledTimes(2)
  expect(mockWrite.mock.calls.flatMap(([jobs]) => jobs)).toEqual([
    expect.objectContaining({ external_job_id: 'meta_456', posted_date: today }),
  ])
})

it.each(['goldmansachs', 'infosys'])('saves undated %s jobs as first seen', async name => {
  jest.isolateModules(() => require('../../scripts/scrape-' + name + '-jobs'))
  const listed = { url: 'https://digitalcareers.infosys.com/company-job/description/reqid/1BR', title, id: '1BR' }
  const role = (id: string, jobTitle: string, country = 'United States') => ({ roleId: id, jobTitle, division: 'Engineering',
    locations: [{ primary: true, city: 'Dallas', state: 'Texas', country }] })
  const lists: unknown[] = name === 'infosys'
    ? [[listed, { ...listed, id: '2BR', title: 'Payroll Clerk' }], [], { title, location: 'Austin, TX', salary: '', description, skills: '' }]
    : [{ data: { roleSearch: { totalCount: 3, items: [role('1', title), role('2', title, 'India'), role('3', 'Payroll Clerk')] } } },
       { data: { roleSearch: { items: [] } } }]
  const page = { goto: async () => ({ status: () => 200, headers: () => ({}) }), on: () => {}, close: async () => {},
    content: async () => '<h1>' + title + '</h1>', waitForFunction: async () => {}, evaluate: async () => lists.shift(),
    locator: () => ({ waitFor: async () => {}, innerText: async () => title + '\nOpportunity Overview\n' + description }) }
  mockLaunch.mockResolvedValueOnce({ close: async () => {}, newContext: async () => ({ newPage: async () => page }) })
  await mockRun()
  expect(mockWrite.mock.calls.flatMap(([jobs]) => jobs)).toEqual([
    expect.objectContaining({ title, posted_date: today, sourceDateProvenance: 'first_seen' }),
  ])
}, 40000)

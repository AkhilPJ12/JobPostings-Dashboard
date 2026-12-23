import { SOURCES } from '@/lib/modules/ingestion/registry'
import { validateEvidence, OllamaExtractionSchema } from '@/lib/modules/enrichment/ollama'

const mockWrite = jest.fn().mockResolvedValue(1)
const mockFetch = jest.fn()
const mockLaunch = jest.fn().mockRejectedValue(new Error('Browser unavailable'))
let mockRun: () => Promise<void>
const mockCompany = { id: 17, name: 'Test', careers_url: 'https://amazon.jobs/en/search?cities=Austin' }
jest.mock('@/lib/modules/ingestion/browser', () => ({ navigateSource: async () => {} }))
jest.mock('playwright', () => ({ chromium: { launch: mockLaunch } }))
jest.mock('@/lib/modules/ingestion/http', () => ({ fetchSource: mockFetch }))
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
  Visa: {
    jobDetails: [
      {
        refNumber: '123',
        countryCode: 'US',
        city: 'Austin',
        jobTitle: title,
        jobDescription: description,
        createdOn: today,
        applyUrl: url,
      },
    ],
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
      if (source.script === 'scrape-pcsx-jobs.ts') {
        const http = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 503 }))
        await expect(mockRun()).rejects.toThrow('Listing HTTP 503')
        expect(http).toHaveBeenCalledTimes(1)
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
    }
  },
)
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

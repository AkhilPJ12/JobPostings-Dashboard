import { boards, boardUrl, type BoardName } from '@/lib/modules/ingestion/boards'
import { collectBoard } from '@/scripts/collect-board'
import { getSourceFailures, resetSourceFailures } from '@/lib/modules/ingestion/health'

const title = 'Senior Software Engineer'
const content = 'Build data infrastructure.'
const today = new Date().toISOString().slice(0, 10)
const url = 'https://example.org/job/123'
const role = {
  id: 123,
  title,
  first_published: today,
  absolute_url: url,
  content,
  location: { name: 'Austin, TX' },
  offices: [{ location: 'Austin, Texas' }],
  departments: [{ name: 'Software' }],
}
const detail = {
  jobPostingInfo: {
    jobReqId: 'R123',
    title,
    externalUrl: url,
    location: 'Austin, TX',
    startDate: today,
    jobDescription: content,
    country: { descriptor: 'United States of America' },
  },
}
const row = { title, postedOn: 'Posted Today', externalPath: '/job/Austin/R123' }
const wd = { total: 1, jobPostings: [row] }
const dell = {
  Id: '123',
  Title: title,
  PostedDate: today,
  PrimaryLocationCountry: 'US',
  PrimaryLocation: 'Austin',
}
const oracle = (...items: unknown[]) => ({ items: [{ requisitionList: items }] })
const ash = {
  id: '1',
  title,
  jobUrl: url,
  location: 'US',
  descriptionPlain: content,
  isListed: true,
  publishedAt: today,
  address: { postalAddress: { addressCountry: 'United States' } },
  team: 'Engineering',
}
const lever = {
  id: '1',
  text: title,
  hostedUrl: 'https://jobs.lever.co/palantir/1',
  categories: { location: 'Austin' },
  country: 'US',
  descriptionPlain: content,
  lists: [{ text: 'Qualifications', content: 'TypeScript' }],
}
function leverReply(items: unknown[], date = today, description = '') {
  return replies(items).mockImplementationOnce(async () => ({ ok: true, json: async () => items }))
    .mockImplementation(async () => ({ ok: true, text: async () =>
      `<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title, datePosted: date, description })}</script>` }))
}
function replies(...payload: unknown[]) {
  return jest.fn().mockImplementation(async () => ({ ok: true, json: async () => payload.shift() }))
}
beforeEach(resetSourceFailures)
it.each(Object.keys(boards) as BoardName[])(
  '%s reads real adapter shape, stable ID and employer link',
  async (name) => {
    const [kind, tenant] = boards[name].split('/')
    const api =
      kind === 'greenhouse'
        ? replies({ jobs: [role, { ...role, id: 321, title: 'Counsel' }] })
        : kind === 'ashby'
          ? replies({ jobs: [ash, { ...ash, isListed: false }] })
          : kind === 'lever'
            ? leverReply([lever, { ...lever, country: 'CA' }])
            : kind === 'oracle'
              ? replies(oracle(dell), { items: [{ Id: '123', ExternalDescriptionStr: content }] })
              : replies(wd, detail)
    const { jobs } = await collectBoard(name, 12, false, api)
    expect(api.mock.calls[0][0]).toContain(tenant)
    expect(boardUrl(name)).toContain(tenant)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({
      company_id: 12,
      title,
      posted_date: today,
      sourceDateProvenance: 'source',
    })
    expect(jobs[0].external_job_id).toMatch(/^[a-z]+_/)
    expect(jobs[0].description).toContain(content)
    expect(jobs[0].job_url).toMatch(/^https:/)
  },
)
it('handles state-only, missing, non-US, stale and duplicate rows', async () => {
  const jobs = [
    role,
    role,
    { ...role, id: 3, offices: [{ location: null }] },
    { ...role, content: null },
    { ...role, first_published: '2001-01-01' },
    { ...role, first_published: '2099-01-01' },
    { ...role, offices: [], location: { name: 'London, UK' } },
    { ...role, departments: [], offices: [{ location: 'US' }] },
  ]
  const result = await collectBoard('SpaceX', 1, true, replies({ jobs }))
  expect(result.jobs).toHaveLength(2)
  expect(getSourceFailures()).toContain('Missing description')
})
it.each([{}, { total: 0, jobPostings: [] }, { total: 1, jobPostings: [] }, { total: 2, jobPostings: [row] }])(
  'rejects broken boards %j',
  async (page) => {
    await expect(collectBoard('Intel', 1, false, replies(page, detail))).rejects.toThrow()
  },
)
it('rejects errors instead of reporting zero matches', async () => {
  await expect(
    collectBoard('SpaceX', 1, false, jest.fn().mockResolvedValue({ ok: false, status: 503 })),
  ).rejects.toThrow('503')
  await expect(
    collectBoard(
      'Dell',
      1,
      false,
      replies(oracle(dell), { items: [{ Id: '444', ExternalDescriptionStr: content }] }),
    ),
  ).rejects.toThrow('Mismatched')
  await expect(
    collectBoard('SpaceX', 1, false, replies({ jobs: [{ ...role, first_published: 'invalid' }] })),
  ).rejects.toThrow('Invalid source date')
})
it('uses offset paging and skips duplicate, expired and international details', async () => {
  const first = { total: 21, jobPostings: Array(20).fill(row) }
  const api = replies(
    first,
    detail,
    { total: 21, jobPostings: [{ ...row, externalPath: '/job/x/1' }] },
    { jobPostingInfo: { ...detail.jobPostingInfo, country: { descriptor: 'Ireland' } } },
  )
  expect((await collectBoard('Intel', 1, false, api)).jobs).toHaveLength(1)
  expect(JSON.parse(api.mock.calls[2][1].body).offset).toBe(20)
  await expect(collectBoard('Intel', 1, false, replies(first, detail, first))).rejects.toThrow('Repeated')
  const expired = { jobPostingInfo: { ...detail.jobPostingInfo, endDate: '2000-01-01' } }
  expect((await collectBoard('Intel', 1, true, replies(first, expired))).jobs).toHaveLength(0)
})
it('skips old and irrelevant summaries before fetching details', async () => {
  const api = replies({
    total: 3,
    jobPostings: [
      { ...row, title: 'Nurse' },
      { ...row, externalPath: '/job/x', postedOn: 'Posted 30+ Days Ago' },
      { ...row, externalPath: '/job/y', postedOn: 'Posted 28 Days Ago' },
    ],
  })
  expect((await collectBoard('Intel', 1, false, api)).details).toBe(0)
  const skip = oracle(
    dell,
    dell,
    { ...dell, Id: '4', Title: 'Lawyer' },
    { ...dell, Id: '6', PrimaryLocationCountry: 'GB' },
    { ...dell, Id: '7', PostedDate: '2000-01-01' },
  )
  expect(
    (
      await collectBoard(
        'Dell',
        1,
        false,
        replies(skip, { items: [{ Id: '123', ExternalDescriptionStr: content }] }),
      )
    ).details,
  ).toBe(1)
})
it('checks normal transport and repeated Oracle pages with full page counts', async () => {
  const api = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify({ jobs: [role] })))
  try {
    expect((await collectBoard('SpaceX', 1)).jobs).toHaveLength(1)
  } finally {
    api.mockRestore()
  }
  const page = oracle(...Array(20).fill({ ...dell, PrimaryLocationCountry: 'CA' }))
  await expect(collectBoard('Dell', 1, false, replies(page, page))).rejects.toThrow('Repeated')
})
it('reports a pagination budget instead of claiming full collection', async () => {
  const pages = Array.from({ length: 200 }, (_, i) =>
    oracle(...Array(20).fill({ ...dell, Id: i, PrimaryLocationCountry: 'CA' })),
  )
  const result = await collectBoard('Dell', 1, false, replies(...pages))
  expect(result.fetched).toBe(4000)
  expect(getSourceFailures()).toContain('Listing or detail budget reached')
})
it('does not assume the US when location and relative date are absent', async () => {
  const page = { total: 1, jobPostings: [{ ...row, postedOn: undefined }] }
  const api = replies(page, { jobPostingInfo: { ...detail.jobPostingInfo, country: null } })
  expect((await collectBoard('Intel', 1, true, api)).jobs).toHaveLength(0)
})

it('requires a verified employer date and prefers the job-specific location', async () => {
  const jobs = [{ ...role, first_published: null }, { ...role, location: { name: 'Starbase, TX' } },
    { ...role, id: 999, location: { name: '' } }]
  const result = await collectBoard('SpaceX', 1, true, replies({ jobs }))
  expect(result.jobs.map(j => j.location)).toEqual(['Starbase, TX', 'Austin, Texas'])
})
it('reads Lever dates and caps samples and labels undated jobs as first seen', async () => {
  const many = Array(4).fill(lever)
  const result = await collectBoard('Palantir', 1, true, leverReply(many, today, 'Full details'))
  expect(result.details).toBe(3)
  expect(result.jobs[0].description).toBe('Full details')
  expect((await collectBoard('Palantir', 1, false, leverReply([lever], '2000-01-01'))).jobs).toEqual([])
  expect((await collectBoard('Palantir', 1, false, leverReply([lever], ''))).jobs)
    .toEqual([expect.objectContaining({ posted_date: today, sourceDateProvenance: 'first_seen' })])
  expect((await collectBoard('Palantir', 1, false, leverReply([{ ...lever, text: 'Staff Software Engineer' }]))).jobs).toEqual([])
  expect(getSourceFailures()).toContain('Lever detail does not match its listing')
  await expect(collectBoard('Palantir', 1, false, replies([{...lever, hostedUrl: url}])))
    .rejects.toThrow('Unexpected Lever')
  const unavailable = replies().mockResolvedValueOnce({ ok: true, json: async () => [lever] })
    .mockResolvedValue({ ok: false, status: 429 })
  await expect(collectBoard('Palantir', 1, false, unavailable)).rejects.toThrow('429')
})
it('merges separate public Oracle qualifications and responsibilities', async () => {
  const api = replies(oracle(dell), {items:[{Id:'123',ExternalDescriptionStr:content,
    ExternalResponsibilitiesStr:'Build software',ExternalQualificationsStr:'TypeScript', ExternalPostedEndDate:today}]})
  const { jobs } = await collectBoard('Dell',1,false,api)
  expect(jobs[0].description).toContain('TypeScript')
  expect(jobs[0].description).toContain('Build software')
  expect(jobs[0].end_date).toBe(today)
})

it('keeps the jobs it read before a company stops answering', async () => {
  const page = { total: 40, jobPostings: [row, ...Array.from({ length: 19 }, (_, i) =>
    ({ title: 'Legal Counsel', externalPath: '/job/Texas/' + i }))] }
  const answers = replies(page, { jobPostingInfo: { ...detail.jobPostingInfo, timeType: 'Full time', remoteType: 'Hybrid' } })
  const api = jest.fn(async () => answers.mock.calls.length < 2 ? answers() : { ok: false, status: 503 }) as jest.Mock
  const { jobs } = await collectBoard('Visa', 1, false, api)
  expect(jobs).toEqual([expect.objectContaining({ sourceHints: { employmentType: 'Full time' },
    structuredSourceFields: { department: null, location_type: 'Hybrid' } })])
  expect(getSourceFailures()).toContain('Visa HTTP 503')
  await expect(collectBoard('Visa', 1, false, replies().mockResolvedValue({ ok: false, status: 503 }))).rejects.toThrow('503')
})
it('retains the first Workday total even when later pages report zero', async () => {
  const page = (offset: number) => ({
    total: offset === 0 ? 41 : 0,
    jobPostings: Array.from({length: offset === 40 ? 1 : 20}, (_,i) => ({
      title: 'Legal Counsel', externalPath: '/job/Texas/' + (offset+i),
    })),
  })
  const api = replies(page(0),page(20),page(40))
  expect((await collectBoard('Visa',1,false,api)).fetched).toBe(41)
  expect(api.mock.calls.map(([, req]) => JSON.parse(req.body).offset)).toEqual([0,20,40])
  expect(JSON.parse(api.mock.calls[0][1].body).appliedFacets.locationCountry).toHaveLength(1)
})

it('queries the Salesforce US facet and verifies the country again on the posting', async () => {
  const api = replies(wd, {jobPostingInfo: {...detail.jobPostingInfo, country: {descriptor: 'Canada'}}})
  expect((await collectBoard('Salesforce', 1, false, api)).jobs).toEqual([])
  const facets = JSON.parse(api.mock.calls[0][1].body).appliedFacets
  expect(facets['CF_-_REC_-_LRV_-_Job_Posting_Anchor_-_Country_from_Job_Posting_Location_Extended'])
    .toEqual(['bc33aa3152ec42d4995f4791a106ed09'])
})

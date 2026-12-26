import { upsertJobsBatch, type DbJob } from '@/scripts/scraper-utils'

const upsert = jest.fn()
const mockSeen = jest.fn()
jest.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => ({
      select: () => ({ in: async () => table === 'job_source_identities' ? mockSeen() : { data: [] } }),
      upsert,
    }),
  }),
}))

const rows = Array.from(
  { length: 12 },
  (_, id) =>
    ({
      external_job_id: String(id),
      company_id: 1,
      title: 'Software Engineer',
      location: '',
      department: '',
      location_type: null,
      employment_type: null,
      description: '',
      summary: '',
      pay_range: '',
      security_clearance: 'N/A',
      h1b_sponsorship: 'N/A',
      posted_date: new Date().toISOString().slice(0, 10),
      is_active: true,
      job_url: 'https://example.org/' + id,
      required_qualifications: [],
      preferred_qualifications: [],
    }) satisfies DbJob,
)

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture'
  upsert.mockReset().mockResolvedValue({ error: null })
  mockSeen.mockReset().mockResolvedValue({ data: [] })
})

it('splits a cancelled write and commits every job exactly once', async () => {
  upsert.mockResolvedValueOnce({ error: { code: '57014', message: 'timeout' } })
  await expect(upsertJobsBatch(rows, 50)).resolves.toBe(12)
  expect(upsert.mock.calls.map(([batch]) => batch.length)).toEqual([10, 5, 5, 2])
  expect(upsert.mock.calls.slice(1).flatMap(([batch]) => batch.map((r: DbJob) => r.external_job_id))).toEqual(
    rows.map((r) => r.external_job_id),
  )
})

it.each([
  ['57014', 1],
  ['23505', 12],
] as const)('stops on %s without replaying', async (code, count) => {
  upsert.mockResolvedValueOnce({ error: { code, message: 'failed' } })
  await expect(upsertJobsBatch(rows.slice(0, count))).rejects.toThrow('failed')
  expect(upsert).toHaveBeenCalledTimes(1)
})

it('rejects nonpositive batch sizes', async () => {
  await expect(upsertJobsBatch(rows, 0)).rejects.toThrow('Invalid batch size')
})

it('keeps domain tags in the hashed source payload and discards out-of-domain work', async () => {
  const input = [
    { ...rows[0], title: 'Senior Supply Chain Analyst' },
    { ...rows[1], title: 'Infrastructure Supply Chain Accounting' },
    { ...rows[2], title: 'Medical Coder' },
  ]
  expect(await upsertJobsBatch(input)).toBe(1)
  expect(upsert.mock.calls[0][0][0].raw_job_payload.source_hints).toEqual({
    domain: 'Supply Chain',
    seniority: 'Senior',
    tags: '["Supply Chain Analytics"]',
  })
  expect(await upsertJobsBatch(input.slice(1))).toBe(0)
  expect(upsert).toHaveBeenCalledTimes(1)
})

it('labels undated jobs with the day they were first seen and never renews them', async () => {
  const today = new Date().toISOString().slice(0, 10)
  const recent = new Date(Date.now() - 3 * 86400000).toISOString()
  mockSeen.mockResolvedValue({ data: [
    { external_job_id: '1', first_seen_at: recent },
    { external_job_id: '2', first_seen_at: '2001-01-01T00:00:00Z' },
  ] })
  const undated = rows.slice(0, 3).map(row => ({ ...row, sourceDateProvenance: 'first_seen' as const }))
  expect(await upsertJobsBatch(undated)).toBe(2)
  expect(upsert.mock.calls[0][0]).toEqual([
    expect.objectContaining({ external_job_id: '0', posted_date: today, date_provenance: 'first_seen' }),
    expect.objectContaining({ external_job_id: '1', posted_date: recent.slice(0, 10), date_provenance: 'first_seen' }),
  ])
  mockSeen.mockResolvedValue({ error: { message: 'offline' } })
  await expect(upsertJobsBatch(undated)).rejects.toThrow('Could not load first-seen dates: offline')
})

it('never publishes expired or future records', async () => {
  expect(await upsertJobsBatch([
    { ...rows[1], posted_date: '2001-01-01' },
    { ...rows[2], posted_date: '2099-01-01' },
    { ...rows[3], end_date: '2001-01-01' },
  ])).toBe(0)
  expect(upsert).not.toHaveBeenCalled()
})

import { upsertJobsBatch, type DbJob } from '@/scripts/scraper-utils'

const upsert = jest.fn()
jest.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ in: async () => ({ data: [] }) }),
      upsert,
    }),
  }),
}))

const rows = Array.from({ length: 12 }, (_, id) => ({
  external_job_id: String(id), company_id: 1, title: 'Engineer',
  location: "", department: "", location_type: null, employment_type: null,
  description: "", summary: "", pay_range: "", security_clearance: "N/A", h1b_sponsorship: "N/A",
  posted_date: new Date().toISOString().slice(0, 10), is_active: true,
  job_url: 'https://example.org/' + id,
  required_qualifications: [], preferred_qualifications: [],
} satisfies DbJob))

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture'
  upsert.mockReset().mockResolvedValue({ error: null })
})

it('splits a cancelled write and commits every job exactly once', async () => {
  upsert.mockResolvedValueOnce({ error: { code: '57014', message: 'timeout' } })
  await expect(upsertJobsBatch(rows, 50)).resolves.toBe(12)
  expect(upsert.mock.calls.map(([batch]) => batch.length)).toEqual([10, 5, 5, 2])
  expect(upsert.mock.calls.slice(1).flatMap(([batch]) => batch.map((r: DbJob) => r.external_job_id)))
    .toEqual(rows.map(r => r.external_job_id))
})

it.each([['57014', 1], ['23505', 12]] as const)('stops on %s without replaying', async (code, count) => {
  upsert.mockResolvedValueOnce({ error: { code, message: 'failed' } })
  await expect(upsertJobsBatch(rows.slice(0, count))).rejects.toThrow('failed')
  expect(upsert).toHaveBeenCalledTimes(1)
})

it('rejects nonpositive batch sizes', async () => {
  await expect(upsertJobsBatch(rows, 0)).rejects.toThrow('Invalid batch size')
})

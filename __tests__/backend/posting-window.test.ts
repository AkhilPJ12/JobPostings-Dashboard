import { currentPosting, postingWindow } from '@/lib/modules/ingestion/window'
import { cleanupOldJobs } from '@/scripts/scraper-utils'

const mockRead = jest.fn()
const mockDelete = jest.fn()
const mockHide = jest.fn()
const mockLT = jest.fn()
const mockOr = jest.fn()
jest.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => {
      const read = { eq: () => read, lt: mockLT, or: mockOr, order: () => read, limit: mockRead }
      mockLT.mockReturnValue(read)
      mockOr.mockReturnValue(read)
      return {
        select: () => read,
        delete: () => ({ in: (_: string, ids: number[]) => ({ lt: (key: string, first: string) => mockDelete(ids, key, first) }) }),
        update: (patch: object) => ({ in: (_: string, ids: number[]) => ({ eq: () => ({ or: (filter: string) => mockHide(ids, patch, filter) }) }) }),
      }
    },
  }),
}))

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture'
  jest.useFakeTimers().setSystemTime(new Date('2026-12-15T00:00:00Z'))
  jest.clearAllMocks()
})
afterEach(() => { jest.useRealTimers() })

it('keeps December 1 through December 14 UTC inclusive and expires it at midnight', () => {
  expect(currentPosting('2026-12-01', undefined, postingWindow(Date.now() - 1))).toBe(true)
  expect(currentPosting('2026-12-01')).toBe(false)
  expect(currentPosting('2026-12-02')).toBe(true)
  expect(currentPosting('2026-12-15', '2026-12-15')).toBe(true)
  expect(currentPosting('2026-12-15', '2026-12-14')).toBe(false)
  expect(currentPosting('2026-12-16')).toBe(false)
  expect(postingWindow(Date.parse('2027-01-01')).first).toBe('2026-12-19')
  expect(postingWindow(Date.parse('2024-03-13')).first).toBe('2024-02-29')
  for (const date of ['', '2024-02-31', '2026-15-10']) expect(currentPosting(date)).toBe(false)
})

it('rechecks expiry on delete, quarantines unverified dates and stops when empty', async () => {
  mockRead.mockResolvedValueOnce({data:[{id:1},{id:2}]}).mockResolvedValueOnce({data:[]})
    .mockResolvedValueOnce({data:[{id:3}]}).mockResolvedValue({data:[]})
  mockDelete.mockResolvedValue({count:2})
  mockHide.mockResolvedValue({count:1})
  expect(await cleanupOldJobs()).toBe(2)
  expect(mockDelete).toHaveBeenCalledWith([1,2], 'posted_date', '2026-12-02')
  expect(mockHide).toHaveBeenCalledWith([3], {is_active:false},expect.stringContaining('date_provenance.eq.legacy_unknown'))
  expect(await cleanupOldJobs()).toBe(0)
  expect(mockDelete).toHaveBeenCalledTimes(1)
})
it('stops on errors and stalled writes', async () => {
  mockRead.mockResolvedValueOnce({error:{message:'read'}}).mockResolvedValue({data:[{id:4}]})
  await expect(cleanupOldJobs()).rejects.toThrow('read')
  mockDelete.mockResolvedValueOnce({error:{message:'write'}}).mockResolvedValueOnce({count:0})
  await expect(cleanupOldJobs()).rejects.toThrow('write')
  await expect(cleanupOldJobs()).rejects.toThrow('No maintenance progress')
})

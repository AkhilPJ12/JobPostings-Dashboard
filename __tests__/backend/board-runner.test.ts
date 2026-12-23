const mockBoard = jest.fn()
const mockWrite = jest.fn()
let mockPending: Promise<void>
jest.mock('@/scripts/collect-board', () => ({ collectBoard: mockBoard }))
jest.mock('@/scripts/scraper-utils', () => ({
  withScraperRun: (_: string, run: () => Promise<void>) => (mockPending = run()),
  getCompany: async () => ({ id: 14 }),
  upsertJobsBatch: mockWrite,
}))
function start(name: string) {
  const args = process.argv
  try {
    process.argv = ['node', 'scrape-board-jobs.ts', name]
    jest.isolateModules(() => require('@/scripts/scrape-board-jobs'))
  } finally {
    process.argv = args
  }
}
it('rejects unknown tenants before collection', () => expect(() => start('Unknown')).toThrow('Unknown board'))
it('passes collected rows to the shared writer', async () => {
  mockBoard.mockResolvedValue({ jobs: [{ title: 'Software Engineer' }], fetched: 10, details: 1 })
  start('Dell')
  await mockPending
  expect(mockBoard).toHaveBeenCalledWith('Dell', 14)
  expect(mockWrite).toHaveBeenCalledWith([{ title: 'Software Engineer' }])
})
it('sets a failing exit code on collection failures', async () => {
  const code = process.exitCode
  const log = jest.spyOn(console, 'error').mockImplementation(() => {})
  try {
    mockBoard.mockRejectedValue(new Error('Missing source'))
    start('SpaceX')
    await mockPending.catch(() => {})
    expect(process.exitCode).toBe(1)
  } finally {
    log.mockRestore()
    process.exitCode = code
  }
})

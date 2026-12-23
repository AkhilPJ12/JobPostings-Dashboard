const mockLaunch = jest.fn()
const mockCollect = jest.fn()
jest.mock('playwright', () => ({ chromium: { launch: mockLaunch } }))
jest.mock('@/scripts/collect-board', () => ({ collectBoard: mockCollect }))
const mockHealth = jest.fn()
jest.mock('@/lib/modules/ingestion/health', () => ({
  getSourceFailures: mockHealth,
  resetSourceFailures: jest.fn(),
}))

const args = process.argv
const exit = process.exitCode
beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  process.exitCode = 0
})
afterEach(() => {
  process.argv = args
  process.exitCode = exit
  jest.restoreAllMocks()
  jest.clearAllMocks()
})

async function run(script: string, ...companies: string[]) {
  process.argv = ['node', script, ...companies]
  await jest.isolateModulesAsync(async () => {
    await require('../../scripts/' + script).completed
  })
}

it('does not continue polling other Workday tenants after throttling', async () => {
  mockCollect
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockRejectedValueOnce(new Error('429'))
    .mockResolvedValue({ jobs: [], fetched: 2, details: 1 })
  await run('board-sample', 'SpaceX', 'Intel', 'Broadcom')
  expect(mockCollect).toHaveBeenCalledTimes(2)
  expect(console.warn).toHaveBeenCalledWith('Broadcom', expect.any(String))
  expect(process.exitCode).toBe(1)
})
it('reports partial samples and still checks independent sources', async () => {
  mockHealth
    .mockReturnValueOnce(['Missing description'])
    .mockReturnValueOnce(['Missing description'])
    .mockReturnValue([])
  mockCollect.mockResolvedValue({ jobs: [{}], fetched: 2, details: 1 })
  await run('board-sample')
  expect(mockCollect).toHaveBeenCalledTimes(20)
  expect(process.exitCode).toBe(1)
})
function browserFixture(status: number, links: string[], html: string) {
  const locator = {
    first: () => locator,
    waitFor: async () => {
      throw new Error('missing')
    },
    evaluateAll: (fn: (elements: unknown[]) => string[]) => fn(links.map((href) => ({ href }))),
    textContent: async () => {
      throw new Error('no title')
    },
    innerText: async () => {
      throw new Error('empty')
    },
  }
  const response = (s: number) => ({ ok: () => s === 200, status: () => s })
  const page = {
    goto: jest.fn().mockResolvedValueOnce(response(status)).mockResolvedValue(response(200)),
    url: () => 'https://site.org',
    locator: () => locator,
    content: async () => html,
    title: async () => 'Product Manager',
    close: jest.fn(),
  }
  const browser = { newPage: async () => page, close: jest.fn() }
  mockLaunch.mockResolvedValue(browser)
  return { page, browser, response }
}
it.each(['blocked', 'empty', 'failed detail', 'unstructured', 'structured'])(
  'reports a %s page and releases browser resources',
  async (kind) => {
    const html =
      '<script type="application/ld+json">' +
      JSON.stringify({
        '@type': 'JobPosting',
        title: 'Software Engineer',
        datePosted: '2026-12-01',
        description: 'Build software',
        jobLocation: { address: { addressCountry: 'US' } },
      }) +
      '</script>'
    const { page, browser, response } = browserFixture(
      kind === 'blocked' ? 403 : 200,
      kind === 'empty' ? [] : ['https://site.org/job/12345'],
      kind === 'structured' ? html : '',
    )
    if (kind === 'failed detail') page.goto.mockResolvedValueOnce(response(404))
    await run('check-careers', 'Oracle')
    expect(page.close).toHaveBeenCalledTimes(1)
    expect(browser.close).toHaveBeenCalledTimes(1)
    expect(process.exitCode).toBe(kind === 'structured' ? 0 : 1)
  },
)

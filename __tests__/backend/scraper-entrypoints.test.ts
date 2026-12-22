import { SOURCES } from '@/lib/modules/ingestion/registry'

// Load the actual CLI modules without opening a browser or writing to Supabase.
jest.mock('playwright', () => ({ chromium: {} }))
jest.mock('@/scripts/scraper-utils', () => ({ withScraperRun: jest.fn().mockResolvedValue(undefined) }))

it.each(SOURCES)('$name starts the registered scraper with the correct company', source => {
  const argv = process.argv
  try {
    process.argv = [argv[0], source.script, ...(source.args ?? [])]
    jest.isolateModules(() => {
      const { withScraperRun } = require('@/scripts/scraper-utils')
      require('../../scripts/' + source.script)
      expect(withScraperRun).toHaveBeenCalledTimes(1)
      expect(withScraperRun).toHaveBeenCalledWith(source.name, expect.any(Function))
    })
  } finally {
    process.argv = argv
  }
})

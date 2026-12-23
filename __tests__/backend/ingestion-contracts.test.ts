import { classifyScrapeResult } from '@/lib/modules/ingestion/contracts'
import { SOURCES, partitionSources } from '@/lib/modules/ingestion/registry'
import { fetchSource } from '@/lib/modules/ingestion/http'
import { parseScrapeProgress, selectSources } from '@/scripts/scrape-all-jobs'

describe('ingestion contracts', () => {
  it('classifies a complete zero-job scrape as successful and partial writes as partial', () => {
    const empty = {
      company: 'Example',
      fetched: 0,
      eligible: 0,
      written: 0,
      rejected: 0,
      complete: true,
      errors: [],
    }
    expect(classifyScrapeResult(empty)).toBe('Successful')
    expect(classifyScrapeResult({ ...empty, eligible: 3, written: 2 })).toBe('Partial')
    expect(classifyScrapeResult({ ...empty, complete: false })).toBe('Partial')
  })

  it('partitions every registered company exactly once per source kind', () => {
    expect(SOURCES).toHaveLength(32)
    expect(new Set(SOURCES.map((source) => source.name)).size).toBe(SOURCES.length)
    for (const kind of ['api', 'browser'] as const) {
      const expected = SOURCES.filter((source) => source.kind === kind)
        .map((source) => source.name)
        .sort()
      const actual = [0, 1, 2, 3]
        .flatMap((batch) => partitionSources(kind, batch).map((source) => source.name))
        .sort()
      expect(actual).toEqual(expected)
    }
  })

  it('rejects invalid runner flags before any source work starts', () => {
    expect(selectSources(['--api-only', '--batch', '0']).sources).toEqual(partitionSources('api', 0))
    expect(() => selectSources(['--ap-only'])).toThrow('Unknown option')
  })

  it('does not retry a source API 404', async () => {
    const mock = jest.fn().mockResolvedValue({ ok: false, status: 404 })
    const result = await fetchSource('https://example.com/jobs', {}, mock as typeof fetch)
    expect(result.status).toBe(404)
    expect(mock).toHaveBeenCalledTimes(1)
  })

  it('recovers committed write progress when a scraper times out before its final result', () => {
    const output = [
      'SCRAPE_PROGRESS_JSON:{"company":"Staples","written":10}',
      'SCRAPE_PROGRESS_JSON:{"company":"Another","written":99}',
      'SCRAPE_PROGRESS_JSON:{"company":"Staples","written":20}',
      'SCRAPE_PROGRESS_JSON:{"company":"Staples","written":',
    ].join('\n')
    expect(parseScrapeProgress(output, 'Staples')).toBe(20)
  })
})

it('rejects a batch outside the configured partitions', () => {
  expect(() => partitionSources('api', 4)).toThrow('Invalid source batch')
})

it('keeps deactivated candidates out of scheduled batches and the seed synchronized', () => {
  const { boards, boardUrl } = require('@/lib/modules/ingestion/boards')
  const { discovery } = require('@/lib/modules/ingestion/discovery')
  const sql = require('node:fs').readFileSync('scripts/sql/2026-12-23-domain-routing.sql', 'utf8')
  const active = new Set(SOURCES.map((s) => s.name))
  const companies = new Set([...active, ...Object.keys(boards), ...Object.keys(discovery)])
  expect(companies.size).toBe(63)
  for (const name of Object.keys(boards)) {
    if (['Visa', 'CarMax', 'Salesforce'].includes(name)) continue
    expect(sql).toContain("('" + name + "','" + boardUrl(name) + "'," + active.has(name) + ')')
  }
  for (const name of Object.keys(discovery)) {
    expect(active.has(name)).toBe(false)
    if (name !== 'American Airlines')
      expect(sql).toContain("('" + name + "','https://" + discovery[name] + "',false)")
  }
})

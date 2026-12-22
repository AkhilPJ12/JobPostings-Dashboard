// Exercise the production server with local RPC fixtures. No CI credentials needed.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const job = { id: 42, title: 'Smoke test engineer', company: 'Example',
  job_url: 'https://example.org/apply', description: 'Maintain the test suite.',
  posted_date: new Date().toISOString().slice(0, 10) }
const api = createServer(async (req, res) => {
  let body = ''
  for await (const chunk of req) body += chunk
  const { p_query, p_id } = JSON.parse(body || '{}')
  const jobs = p_query?.q ? [] : [job]
  const fixtures = {
    search_jobs: { jobs, page: 1, pageSize: 20, total: jobs.length },
    get_public_job: p_id === job.id ? job : null,
    get_job_facets: { companies: [{ value: job.company, count: 1 }], departments: [],
      employmentTypes: [], visaSponsorship: [], securityClearance: [] },
    get_public_scraper_statuses: [],
    get_public_enrichment_health: { pending: 0, failed: 0 },
  }
  const method = req.url.split('?')[0].split('/').pop()
  res.writeHead(Object.hasOwn(fixtures, method) ? 200 : 404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(fixtures[method]))
})
api.listen(43130, '127.0.0.1')
await once(api, 'listening')
const base = 'http://127.0.0.1:43129'
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:43130',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'smoke-fixture', SMOKE_BUILD: '1' }
// Next inlines public variables at build time. Keep the fixture build separate.
const build = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { stdio: 'inherit', env })
const [code] = await once(build, 'exit')
if (code !== 0) {
  api.close()
  throw new Error('Smoke build failed')
}
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '43129'], {
  stdio: 'inherit',
  env,
})
let browser
try {
  for (let i = 0; i < 60; i++) {
    assert.equal(server.exitCode, null, 'Next server exited')
    if (await fetch(base + '/support').then(r => r.ok).catch(() => false)) break
    await delay(250)
  }
  browser = await chromium.launch()
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(base)
  await page.locator('a[href="/jobs/42"]').first().click()
  await page.waitForURL(base + '/jobs/42')
  await page.getByRole('heading', { name: job.title }).waitFor()
  await page.locator('a[href="https://example.org/apply"]').first().waitFor()
  await page.goto(base + '/?q=unmatched')
  await page.getByText('No jobs found', { exact: true }).waitFor()
  const status = await fetch(base + '/api/scraper-status')
  assert.equal(status.status, 200)
  assert.deepEqual((await status.json()).statuses, [])
  assert.deepEqual(errors, [])
  console.log('Chromium smoke checks passed')
} finally {
  server.kill()
  api.close()
  await browser?.close()
}

import { chromium, errors } from 'playwright'
import { navigateSource } from '../lib/modules/ingestion/browser'
import { microsoftDetail } from '../lib/modules/ingestion/details'
import { routeRole } from '../lib/modules/ingestion/domains'
import { currentPosting } from '../lib/modules/ingestion/window'
import { noteSourceFailure } from '../lib/modules/ingestion/health'
import { getCompany, parsePostedDate, upsertJobsBatch, withScraperRun, type DbJob } from './scraper-utils'

async function scrape() {
  const company = await getCompany('Microsoft')
  const url = new URL(company.careers_url || 'https://apply.careers.microsoft.com/careers')
  url.searchParams.delete('pid')
  url.searchParams.set('start', '0')
  const browser = await chromium.launch()
  const deadline = Date.now() + 510000
  try {
    const context = await browser.newContext()
    const page = await context.newPage()
    await navigateSource(page, url.href, { waitUntil: 'domcontentloaded', timeout: 30000 })
    const selector = 'a[id^="job-card-"][href^="/careers/job/"]'
    const links = page.locator(selector)
    const seen = new Set<string>()
    for (let n = 1; ; n++) {
      await links.first().waitFor({ timeout: 12000 })
      const cards = await links.evaluateAll(els => els.map(el => ({
        url: (el as HTMLAnchorElement).href, text: (el as HTMLElement).innerText,
      })))
      const before = seen.size
      const jobs: DbJob[] = []
      for (const card of cards) {
        if (seen.has(card.url)) continue
        seen.add(card.url)
        const title = card.text.split('\n')[0].trim()
        if (!routeRole(title) && !/analyst|manager|scientist|consultant/i.test(title)) continue
        const detail = await context.newPage()
        try {
          await navigateSource(detail, card.url, { waitUntil: 'domcontentloaded', timeout: 25000 })
          await detail.waitForFunction(() => document.body?.innerText.includes('Date posted') &&
            document.body.innerText.length > 1000, null, { timeout: 10000 })
          const facts = microsoftDetail(await detail.locator('body').innerText(), title)
          if (!facts) {
            noteSourceFailure('Incomplete Microsoft detail')
            continue
          }
          const day = parsePostedDate(facts.posted)
          if (!day || !currentPosting(day) || !/\bUnited States\b/.test(facts.location)) continue
          jobs.push({ company_id: company.id, external_job_id: 'microsoft_' + facts.id, title,
            description: facts.description, location: facts.location, posted_date: day, job_url: card.url,
            department: facts.department, structuredSourceFields: { department: facts.department || null },
            employment_type: null, location_type: null, summary: '', pay_range: '',
            required_qualifications: [], preferred_qualifications: [], security_clearance: 'N/A',
            h1b_sponsorship: 'N/A', is_active: true })
        } catch (error) {
          if (!(error instanceof errors.TimeoutError)) throw error
          noteSourceFailure('Microsoft detail timed out')
        } finally { await detail.close() }
      }
      if (seen.size === before) throw Error('Repeated Microsoft page')
      await upsertJobsBatch(jobs)
      console.log('Microsoft page', n, 'seen', seen.size, 'dated', jobs.length)
      const next = page.getByLabel('Next jobs', {exact:true})
      if (!await next.count() || await next.isDisabled()) break
      if (cards.every(c => /Posted (?:1[5-9]|[2-9]\d) days ago|Posted \d+ months? ago/i.test(c.text))) break
      if (Date.now() > deadline) {
        noteSourceFailure('Microsoft pagination time limit reached')
        break
      }
      await next.click({timeout: 7000})
      await page.waitForFunction(({selector,previous}) =>
        Array.from(document.querySelectorAll(selector)).some(a => !previous.includes((a as HTMLAnchorElement).href)),
        { selector, previous: cards.map(c => c.url) }, { timeout: 15000 })
    }
  } finally { await browser.close() }
}
withScraperRun('Microsoft', scrape).catch(e => {console.error(e); process.exitCode = 1})

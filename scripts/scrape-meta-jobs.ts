import { sameTitle } from '../lib/modules/ingestion/details'
import { chromium } from 'playwright'
import { navigateSource } from '../lib/modules/ingestion/browser'
import { routeRole } from '../lib/modules/ingestion/domains'
import { parseJobPosting } from '../lib/modules/ingestion/adapters/job-posting'
import { currentPosting } from '../lib/modules/ingestion/window'
import { fetchSource } from '../lib/modules/ingestion/http'
import { noteSourceFailure } from '../lib/modules/ingestion/health'
import { cleanHtml, getCompany, upsertJobsBatch, withScraperRun, type DbJob } from './scraper-utils'

// Search sort order can include older reposts. Verify the date on each individual job.
async function scrapeMetaJobs() {
  const company = await getCompany('Meta')
  const browser = await chromium.launch({ headless: true })
  const deadline = Date.now() + 510000
  const seen = new Set<string>()
  try {
    const page = await browser.newPage()
    const listing = company.careers_url || 'https://www.metacareers.com/jobsearch?sort_by_new=true'
    await navigateSource(page, listing, { waitUntil: 'domcontentloaded', timeout: 45000 })
    const selector = 'a[href*="/profile/job_details/"]'
    await page.locator(selector).first().waitFor({ timeout: 15000 })
    for (let number = 1; ; number++) {
      const cards = await page.locator(selector).evaluateAll(links => links.map(a => ({
        url: (a as HTMLAnchorElement).href,
        title: (a as HTMLElement).innerText.split('\n')[0].trim(),
      })))
      const jobs: DbJob[] = []
      const before = seen.size
      await Promise.all(cards.map(async card => {
        const id = /^https:\/\/www\.metacareers\.com\/profile\/job_details\/(\d+)\/?(?:\?.*)?$/.exec(card.url)?.[1]
        if (!id || seen.has(id)) return
        seen.add(id)
        if (!routeRole(card.title) && !/manager|analyst|scientist|consultant/i.test(card.title)) return
        const response = await fetchSource(card.url)
        if (!response.ok) throw new Error('Meta detail HTTP ' + response.status)
        const job = parseJobPosting(await response.text())
        if (!job?.postedDate || !sameTitle(job.title, card.title)) {
          noteSourceFailure('Missing date or changed Meta job title')
          return
        }
        if (!currentPosting(job.postedDate) || !/\b(US|USA|United States)$/i.test(job.location)) return
        const description = cleanHtml(job.descriptionHtml)
        if (!description) {
          noteSourceFailure('Missing Meta job description')
          return
        }
        jobs.push({
          company_id: company.id, external_job_id: 'meta_' + id, title: job.title,
          location: job.location, posted_date: job.postedDate, sourceDateProvenance: 'source',
          description, job_url: card.url, department: '', summary: '', location_type: null,
          employment_type: null, required_qualifications: [], preferred_qualifications: [],
          pay_range: '', security_clearance: 'N/A', h1b_sponsorship: 'N/A', is_active: true,
        })
      }))
      if (before === seen.size) throw new Error('Empty or repeated Meta page')
      await upsertJobsBatch(jobs)
      console.log('Meta page', number, 'seen', seen.size, 'eligible before routing', jobs.length)
      const pagination = (await page.locator('body').innerText()).match(/Page (\d+) of ([\d,]+)/)
      if (!pagination || Number(pagination[1]) !== number) throw new Error('Unexpected Meta pagination')
      if (number === Number(pagination[2].replace(/,/g, ''))) break
      if (Date.now() >= deadline) {
        noteSourceFailure('Meta pagination time limit reached')
        break
      }
      await page.getByLabel(/next (week|page)/i).click({timeout: 8000})
      await page.waitForFunction(({selector, previous, number}) =>
        document.body?.innerText.includes('Page ' + (number + 1) + ' of ') &&
        Array.from(document.querySelectorAll(selector)).some(a =>
          !previous.includes((a as HTMLAnchorElement).href)),
        {selector, previous: cards.map(card => card.url), number}, {timeout: 15000})
    }
  } finally {
    await browser.close()
  }
}

withScraperRun('Meta', scrapeMetaJobs).catch(error => {
  console.error('Meta failed', error)
  process.exitCode = 1
})

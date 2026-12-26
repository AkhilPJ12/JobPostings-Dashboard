import { sameTitle } from '../lib/modules/ingestion/details'
import { routeRole } from '../lib/modules/ingestion/domains'
import { roleDetail } from '../lib/modules/ingestion/publication'
import { noteSourceFailure } from '../lib/modules/ingestion/health'
import { currentPosting } from '../lib/modules/ingestion/window'
import { navigateSource } from '../lib/modules/ingestion/browser'
/**
 * Infosys Jobs Scraper
 *
 * Scrapes job listings from digitalcareers.infosys.com.
 * List page: paginated via page param, up to 100 per page.
 * Detail page: has salary, skills, description — but NO posted date.
 * Undated jobs are saved with the day they were first seen.
 *
 * Usage: pnpm exec tsx scripts/scrape-infosys-jobs.ts
 */

import { BrowserContext, chromium } from 'playwright'
import {
    DbJob, getCompany, upsertJobsBatch, getCompanyJobCount, logSummary,
    extractPayRange,
    detectSecurityClearance, detectH1BSponsorship,
    determineLocationType, determineEmploymentType,
    normalizeDepartment,
    sleep, randomDelay, withScraperRun,
} from './scraper-utils'

const CONFIG = {
    companyName: 'Infosys',
    maxPages: 6, // 100 per page × 6 = 600 (total ~560 US jobs)
}

type ListJob = { url: string; title: string; id: string }

async function fetchInfosysDetail(context: BrowserContext, jobUrl: string): Promise<{
    posted: string; title: string; location: string; salary: string; description: string; skills: string
} | null> {
    const page = await context.newPage()
    try {
        await navigateSource(page, jobUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await sleep(randomDelay(2000, 4000))

        const facts = await page.evaluate(() => {
            const body = document.body.innerText || ''
            const titleEl = document.querySelector('h1') || document.querySelector('[class*=job-title]')
            const title = titleEl?.textContent?.trim() || ''
            const locMatch = body.match(/Work Location\s*([^\n]+)/i)
            const salMinMatch = body.match(/Salary min\s*(\d+)/i)
            const salMaxMatch = body.match(/Salary max\s*(\d+)/i)
            const salary = salMinMatch && salMaxMatch ? `$${Number(salMinMatch[1]).toLocaleString()} - $${Number(salMaxMatch[1]).toLocaleString()}` : ''
            const skillsMatch = body.match(/Skills\s*([^\n]+)/i)

            // Description: everything after the metadata
            const descStart = body.indexOf('Infosys is seeking') > -1 ? body.indexOf('Infosys is seeking') : body.indexOf('Job Description')
            const desc = descStart > -1 ? body.slice(descStart).split(/\nApply now\n/i)[0].trim() : ''

            return {
                title,
                location: locMatch?.[1]?.trim() || '',
                salary,
                description: desc,
                skills: skillsMatch?.[1]?.trim() || '',
            }
        })
        const posting = roleDetail(await page.content(), facts.title, await page.locator('body').innerText())
        if (!posting) {
            noteSourceFailure('Infosys detail does not show the requested role')
            return null
        }
        return { ...facts, posted: posting.postedDate || '' }
    } catch {
        noteSourceFailure('Unable to read Infosys detail')
        return null
    } finally {
        await page.close()
    }
}

async function scrapeInfosysJobs() {
    console.log(`🚀 Infosys Jobs Scraper`)
    console.log(`📅 Checking employer detail dates\n`)

    const company = await getCompany(CONFIG.companyName)
    console.log(`✅ Company: ${company.name} (id: ${company.id})`)

    const urls = [company.careers_url, company.careers_url_1].filter(Boolean) as string[]
    if (urls.length === 0) { console.error('❌ No careers URL'); return }

    const deadline = Date.now() + 510_000
    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        viewport: { width: 1280, height: 900 },
    })

    try {
        const allJobLinks: ListJob[] = []
        const seenIds = new Set<string>()


        for (const [urlIdx, baseUrl] of urls.entries()) {
            if (urlIdx > 0) console.log(`\n🔗 Scraping secondary URL (careers_url_1)...`)
            console.log(`🔗 URL: ${baseUrl}`)

            for (let pageNum = 1; pageNum <= CONFIG.maxPages; pageNum++) {
                const url = baseUrl.replace(/page=\d+/, `page=${pageNum}`)
                console.log(`📄 Page ${pageNum}...`)

                const page = await context.newPage()
                await navigateSource(page, url, { waitUntil: 'domcontentloaded', timeout: 60000 })
                await sleep(randomDelay(5000, 8000))

                const links = await page.evaluate(() => {
                    return Array.from(document.querySelectorAll('a[href*="/company-job/description/reqid/"]'))
                        .map(a => {
                            const href = (a as HTMLAnchorElement).href
                            const idMatch = href.match(/reqid\/([^/]+)/)
                            return { url: href, title: a.textContent?.trim().split('\n')[0]?.trim() || '', id: idMatch?.[1] || '' }
                        })
                        .filter(j => j.id && j.title.length > 3)
                })
                await page.close()

                if (links.length === 0) { console.log('   📭 No jobs. Done.'); break }

                let added = 0
                for (const l of links) {
                    if (!seenIds.has(l.id)) { seenIds.add(l.id); allJobLinks.push(l); added++ }
                }
                console.log(`   ✅ ${added} new (${allJobLinks.length} total)`)
            }
        }

        console.log(`\n📋 ${allJobLinks.length} jobs. Fetching details...`)
        if (allJobLinks.length === 0) { console.log('⚠️  No jobs found.'); return }

        const links = allJobLinks.filter(link => routeRole(link.title))
        const detailConcurrency = 4
        let collected = 0
        let upsertedCount = 0

        for (let i = 0; i < links.length; i += detailConcurrency) {
            if (Date.now() >= deadline) {
                noteSourceFailure('Infosys stopped at its time limit')
                break
            }
            const batch = links.slice(i, i + detailConcurrency)
            const collectedJobs: DbJob[] = []
            console.log(`🔍 Details ${i + 1}–${Math.min(i + detailConcurrency, links.length)} / ${links.length}`)

            const details = await Promise.all(batch.map(j => fetchInfosysDetail(context, j.url)))

            for (let k = 0; k < batch.length; k++) {
                const d = details[k]
                if (!d || (d.posted && !currentPosting(d.posted))) continue
                if (!sameTitle(d.title, batch[k].title)) {
                    noteSourceFailure('Infosys link does not match listing')
                    continue
                }
                const title = d.title
                const location = d?.location || ''
                const fullText = [title, location, d?.description || ''].join('\n')

                const job: DbJob = {
                    company_id: company.id,
                    external_job_id: `infosys_${batch[k].id}`,
                    title: title.slice(0, 250),
                    location: location.slice(0, 250),
                    location_type: determineLocationType(location),
                    department: normalizeDepartment('General', title),
                    employment_type: determineEmploymentType(title),
                    posted_date: d.posted || new Date().toISOString().slice(0, 10),
                    sourceDateProvenance: d.posted ? 'source' : 'first_seen',
                    description: d?.description || '',
                    summary: `${title} at Infosys - ${location}`.slice(0, 250),
                    required_qualifications: [],
                    preferred_qualifications: [],
                    pay_range: d?.salary || extractPayRange(fullText),
                    security_clearance: detectSecurityClearance(fullText),
                    h1b_sponsorship: detectH1BSponsorship(fullText),
                    job_url: batch[k].url,
                    is_active: true,
                }
                collectedJobs.push(job)
            }
            // Save as we go so the time limit cannot lose finished work.
            if (collectedJobs.length) upsertedCount += await upsertJobsBatch(collectedJobs)
            collected += collectedJobs.length
            await sleep(randomDelay(300, 800))
        }

        const dbCount = await getCompanyJobCount(company.id)
        logSummary(CONFIG.companyName, collected, upsertedCount, dbCount, urls[0])
    } finally {
        await browser.close()
    }
}

withScraperRun(CONFIG.companyName, scrapeInfosysJobs).catch(err => {
    console.error('💥 Fatal error:', err)
    process.exit(1)
})

/**
 * Generic Workday Jobs Scraper
 *
 * Reads the public CXS API behind any *.myworkdayjobs.com site, using the filters
 * in the company's career URL. A browser is only needed when CVS hides a location.
 *
 * Usage: pnpm exec tsx scripts/scrape-workday-jobs.ts "CVS"
 */

import { chromium, type Browser } from 'playwright'
import { navigateSource } from '../lib/modules/ingestion/browser'
import { cvsLocation, workdayLocation, workdayWorkMode } from '../lib/modules/ingestion/details'
import { routeRole } from '../lib/modules/ingestion/domains'
import { noteSourceFailure } from '../lib/modules/ingestion/health'
import { fetchSource } from '../lib/modules/ingestion/http'
import { currentPosting } from '../lib/modules/ingestion/window'
import {
    type DbJob, cleanHtml, getCompany, getCompanyJobCount, isUSLocation, logSummary,
    parsePostedDate, parseRelativePostedDate, truncateField, upsertJobsBatch, withScraperRun,
} from './scraper-utils'

const PAGE_SIZE = 20
const MAX_PAGES = 120
// The orchestrator stops a company after ten minutes. Finish cleanly before that.
const TIME_BUDGET_MS = 510_000

type WorkdayPosting = {
    title?: string
    externalPath?: string
    locationsText?: string
    postedOn?: string
    bulletFields?: string[]
}

type WorkdayDetail = {
    title?: string
    jobDescription?: string
    additionalLocations?: string[]
    location?: string
    country?: { descriptor?: string } | null
    remoteType?: string
    timeType?: string
    postedOn?: string
    startDate?: string
    endDate?: string
}

/** Split a career URL into its API address and the filters chosen on the site. */
export function workdaySource(careerUrl: string) {
    const url = new URL(careerUrl)
    const parts = url.pathname.split('/').filter(Boolean)
    const hasLanguage = /^[a-z]{2}(-[A-Z]{2})?$/.test(parts[0] || '')
    const language = hasLanguage ? parts[0] : 'en-US'
    const site = parts[hasLanguage ? 1 : 0]
    if (!url.hostname.endsWith('.myworkdayjobs.com') || !site) throw new Error('Not a Workday career URL')
    const facets: Record<string, string[]> = {}
    for (const key of ['locationCountry', 'locationHierarchy1', 'locationHierarchy2',
        'jobFamilyGroup', 'jobFamily', 'timeType', 'workerSubType']) {
        const values = url.searchParams.getAll(key)
        if (values.length) facets[key] = values
    }
    return {
        api: `${url.origin}/wday/cxs/${url.hostname.split('.')[0]}/${site}`,
        page: `${url.origin}/${language}/${site}`,
        facets,
    }
}

async function readJson(url: string, body?: object) {
    const headers = { Accept: 'application/json', 'Accept-Language': 'en-US' }
    const response = await fetchSource(url, body
        ? { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : { headers })
    // During maintenance Workday answers with an error or an HTML notice.
    if (!response.ok) throw new Error(`Workday HTTP ${response.status}`)
    return response.json().catch(() => { throw new Error('Workday is unavailable or returned a non-JSON page') })
}

async function scrape(companyName: string) {
    const company = await getCompany(companyName)
    const urls = [company.careers_url, company.careers_url_1].filter(Boolean) as string[]
    if (!urls.length) throw new Error(`No careers URL for ${companyName}`)

    const deadline = Date.now() + TIME_BUDGET_MS
    const prefix = companyName.toLowerCase().replace(/[^a-z0-9]/g, '')
    const seen = new Set<string>()
    let browser: Browser | undefined
    let collected = 0
    let written = 0

    async function cvsPageLocation(id: string, title: string, path: string) {
        browser ??= await chromium.launch({ headless: true })
        const page = await browser.newPage()
        try {
            const slug = path.split('/').pop()?.split('_')[0].replace(/-+/g, '-') || ''
            await navigateSource(page, `https://jobs.cvshealth.com/us/en/job/${id}/${encodeURIComponent(slug)}`,
                { waitUntil: 'domcontentloaded', timeout: 30000 })
            await page.waitForFunction(value => document.body?.innerText.includes(value), id, { timeout: 12000 })
            return cvsLocation(await page.locator('body').innerText(), id, title)
        } catch {
            noteSourceFailure('CVS location lookup failed')
            return ''
        } finally {
            await page.close()
        }
    }

    async function readPosting(source: ReturnType<typeof workdaySource>, posting: WorkdayPosting): Promise<DbJob | null> {
        const listed = (posting.title || '').trim()
        const path = (posting.externalPath || '').trim()
        const id = (posting.bulletFields?.[0] || path.split('_').pop() || '').trim()
        if (!id || !listed || !path || seen.has(id)) return null
        seen.add(id)
        if (/30\+/.test(posting.postedOn || '')) return null
        const listedDate = parseRelativePostedDate(posting.postedOn)
        if (listedDate && !currentPosting(listedDate)) return null
        if (!routeRole(listed)) return null
        // "6 Locations" names no country. The posting itself does.
        const listedLocation = (posting.locationsText || '').trim()
        const counted = /^\d+ locations?$/i.test(listedLocation)
        if (listedLocation && !counted && !isUSLocation(listedLocation) && !/remote/i.test(listedLocation)) return null

        const detail = (await readJson(source.api + path) as { jobPostingInfo?: WorkdayDetail }).jobPostingInfo
        const description = cleanHtml(detail?.jobDescription || '')
        if (!detail || !description) {
            noteSourceFailure('Workday job detail missing')
            return null
        }
        const country = detail.country?.descriptor || ''
        if (country && !/^United States( of America)?$/.test(country)) return null
        const title = detail.title?.trim() || listed
        let location = workdayLocation(detail, listedLocation)
        const cvsId = companyName === 'CVS' ? id.match(/^R\d+/)?.[0] : undefined
        if (!location && cvsId) location = await cvsPageLocation(cvsId, title, path)
        if (!location) {
            noteSourceFailure('Workday location unavailable')
            return null
        }
        if (!country && !isUSLocation(location) && !/remote/i.test(location)) return null
        const posted = parsePostedDate(detail.startDate) || parseRelativePostedDate(detail.postedOn) || listedDate
        const end = detail.endDate?.slice(0, 10) || null
        if (!posted || !currentPosting(posted, end)) return null

        return {
            company_id: company.id,
            external_job_id: `${prefix}_${id}`,
            title: truncateField(title),
            location: truncateField(location),
            location_type: null,
            department: '',
            employment_type: null,
            posted_date: posted,
            end_date: end,
            description,
            summary: '',
            required_qualifications: [],
            preferred_qualifications: [],
            pay_range: '',
            security_clearance: 'N/A',
            h1b_sponsorship: 'N/A',
            structuredSourceFields: { location_type: workdayWorkMode(detail.remoteType) },
            sourceHints: { employmentType: detail.timeType || '' },
            job_url: truncateField(source.page + path),
            is_active: true,
        }
    }

    try {
        sites: for (const careerUrl of urls) {
            const source = workdaySource(careerUrl)
            let total = 0
            let oldPages = 0
            for (let page = 0; page < MAX_PAGES; page++) {
                const offset = page * PAGE_SIZE
                const list = await readJson(source.api + '/jobs',
                    { limit: PAGE_SIZE, offset, searchText: '', appliedFacets: source.facets }) as
                    { total?: number, jobPostings?: WorkdayPosting[] }
                const postings = list.jobPostings
                // Some sites report a total of zero after the first page.
                if (!page) total = list.total || 0
                if (!Array.isArray(postings) || (!postings.length && offset < total) || (!page && !total)) {
                    throw new Error('Missing Workday listings')
                }
                const jobs: DbJob[] = []
                for (const posting of postings) {
                    const job = await readPosting(source, posting)
                    if (job) jobs.push(job)
                }
                // Save each page, so a later failure keeps what was already read.
                collected += jobs.length
                if (jobs.length) written += await upsertJobsBatch(jobs)
                console.log(`${companyName} page ${page + 1}: ${jobs.length} eligible, ${offset + postings.length} of ${total} read`)

                const old = postings.length > 0 && postings.every(posting => {
                    const day = parseRelativePostedDate(posting.postedOn)
                    return /30\+/.test(posting.postedOn || '') || (day !== null && !currentPosting(day))
                })
                oldPages = old ? oldPages + 1 : 0
                if (oldPages >= 3 || offset + postings.length >= total) break
                if (page === MAX_PAGES - 1) noteSourceFailure('Workday page limit reached')
                if (Date.now() > deadline) {
                    noteSourceFailure('Workday time limit reached')
                    break sites
                }
            }
        }
    } finally {
        await browser?.close()
    }
    logSummary(companyName, collected, written, await getCompanyJobCount(company.id), urls[0])
}

const companyArg = process.argv[2]
if (!companyArg) throw new Error('Usage: scrape-workday-jobs.ts <companyName>')
withScraperRun(companyArg, () => scrape(companyArg)).catch(error => {
    console.error(error)
    process.exitCode = 1
})

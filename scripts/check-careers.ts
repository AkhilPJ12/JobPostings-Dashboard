import { parseJobPosting } from '../lib/modules/ingestion/adapters/job-posting'
import { routeRole } from '../lib/modules/ingestion/domains'
// Opt-in rendered career page checks. No credentials, form submissions or DB imports.
import { chromium } from 'playwright'
import { discovery, postingLinks } from '../lib/modules/ingestion/discovery'

async function check() {
  const browser = await chromium.launch()
  try {
    for (const [name, address] of Object.entries(discovery)) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
      const page = await browser.newPage()
      try {
        const response = await page.goto('https://' + address, {
          waitUntil: 'domcontentloaded',
          timeout: 22000,
        })
        if (!response?.ok()) throw new Error('HTTP ' + response?.status())
        await page
          .locator('a[href*="/job/"], a[href*="/jobs/"], a[href*="/search/"]')
          .first()
          .waitFor({ state: 'attached', timeout: 6000 })
          .catch(() => {})
        const hrefs = await page
          .locator('a[href]')
          .evaluateAll((links) =>
            links.map((l) => (l as HTMLAnchorElement).href).filter((h) => h?.startsWith('https://')),
          )
        const links = postingLinks(new URL(page.url()).host, hrefs)
        if (!links.length) throw new Error('No verified job links')
        const detail = await page.goto(links[0], { waitUntil: 'domcontentloaded', timeout: 18000 })
        if (!detail?.ok()) throw new Error('Detail HTTP ' + detail?.status())
        await page
          .locator('h1')
          .first()
          .waitFor({ state: 'visible', timeout: 5000 })
          .catch(() => {})
        const posting = parseJobPosting(await page.content())
        const title =
          posting?.title ||
          (await page
            .locator('h1')
            .first()
            .textContent({ timeout: 1500 })
            .catch(() => '')) ||
          (await page.title())
        const body =
          posting?.descriptionHtml ||
          (await page
            .locator('main')
            .first()
            .innerText({ timeout: 1500 })
            .catch(() => ''))
        const role = routeRole(title, '', body)
        console.log(
          JSON.stringify({
            name,
            links: links.length,
            structured: Boolean(posting),
            title: title.trim().slice(0, 80),
            descriptionLength: body.length,
            location: posting?.location,
            date: posting?.postedDate,
            category: role?.category,
          }),
        )
        if (!posting?.postedDate || !posting.location || !posting.descriptionHtml) process.exitCode = 1
      } catch (e) {
        console.error(name, String(e).split('\n')[0])
        process.exitCode = 1
      } finally {
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
}
export const completed = check()

import { parseJobPosting } from './adapters/job-posting'
import { sameTitle } from './details'

/** Only explicit publication evidence on the requested role qualifies.
 * Do not infer dates from sort order, crawl time or application deadlines.
 */
export function publicationDetail(html: string, title: string, visible = '') {
  const posting = parseJobPosting(html)
  if (posting && !sameTitle(posting.title, title)) return null
  if (posting?.postedDate) return posting
  const lines = visible.split('\n').map(s => s.trim())
  if (!lines.some(line => sameTitle(line, title))) return null
  const dates = [...visible.matchAll(/^(?:posted on|date posted|posting date|posted date)\s*:?\s*(\d{4}-\d\d-\d\d)\s*$/gim)]
  if (dates.length !== 1) return null
  const date = dates[0][1]
  if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return null
  return {
    title, postedDate: date, descriptionHtml: posting?.descriptionHtml || '',
    location: posting?.location || '', jobId: posting?.jobId || '',
  }
}

/** The same check for sources that publish no date. The requested role must be on
 * the page. An empty postedDate means the job can only be labelled "first seen".
 */
export function roleDetail(html: string, title: string, visible = '') {
  const dated = publicationDetail(html, title, visible)
  if (dated) return dated
  const posting = parseJobPosting(html)
  if (posting ? !sameTitle(posting.title, title) : !visible.split('\n').some(line => sameTitle(line.trim(), title))) return null
  return { title, postedDate: '', descriptionHtml: posting?.descriptionHtml || '',
    location: posting?.location || '', jobId: posting?.jobId || '' }
}

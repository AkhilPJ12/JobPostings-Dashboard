import { sameTitle } from './details'
import { currentPosting, postingWindow } from './window'

type Evidence = { id: string, title: string, posted: string }

/** Compare the employer's displayed publication date with its live search record.
 * Older schema.org timestamps are retained for review, never used as a refresh date.
 */
export function reviewIbmPage(text: string, expected: Pick<Evidence, 'id' | 'title'>,
  listing?: Evidence, window = postingWindow()) {
  if (/this job is closed and we are no longer accepting applications/i.test(text))
    return { status: 'closed', date: null }
  const id = text.match(/Job ID\s*\n(\d+)\b/i)?.[1]
  const match = text.match(/Date posted\s*\n(\d{1,2})-([a-z]{3})-(\d{4})\b/i)
  const month = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(match?.[2].toLowerCase() || '') + 1
  if (!match || !month || id !== expected.id || !text.split('\n').some(line => sameTitle(line, expected.title)))
    return { status: 'review', date: null }
  const date = [match[3], String(month).padStart(2, '0'), match[1].padStart(2, '0')].join('-')
  if (!currentPosting(date, null, { first: '1900-01-01', today: window.today }))
    return { status: 'review', date: null }
  if (date < window.first) return { status: 'expired', date }
  if (!listing || listing.id !== id || !sameTitle(listing.title, expected.title) ||
      listing.posted !== date || !/^Apply now$/im.test(text)) return { status: 'review', date }
  return { status: 'verified', date }
}

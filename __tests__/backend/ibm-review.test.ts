import { reviewIbmPage } from '@/lib/modules/ingestion/ibm'

const window = { first: '2026-12-12', today: '2026-12-25' }
const record = { id: '123', title: 'Java Engineer', posted: window.first }
const page = 'Java Engineer\nApply now\nDate posted\n12-Dec-2026\nJob ID\n123'
const review = (text: string, feed = record) => reviewIbmPage(text, record, feed, window)
test('checks displayed date against current feed on day 14', () => {
  expect(review(page)).toEqual({status: 'verified', date: window.first})
  expect(review(page.replace('12-Dec','11-Dec')).status).toBe('expired')
  expect(review('Sorry, this job is closed and we are no longer accepting applications').status).toBe('closed')
})
test.each(['26-Dec', '31-Nov', '12-NUL'])('rejects invalid or future date %s', date => {
  expect(review(page.replace('12-Dec',date)).status).toBe('review')
})
test('holds unverified IBM jobs', () => {
  for (const token of ['Java', '123', 'Apply now', 'Date posted'])
    expect(review(page.replace(token, '')).status).toBe('review')
  for (const patch of [{posted: window.today}, {title: 'Engineer'}, {id: '124'}])
    expect(review(page, {...record, ...patch}).status).toBe('review')
  expect(reviewIbmPage(page, record, undefined, window).status).toBe('review')
})

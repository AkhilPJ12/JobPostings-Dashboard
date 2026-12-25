import { publicationDetail } from '@/lib/modules/ingestion/publication'

const title = 'Software Engineer'
const day = '2026-12-20'
const html = '<script nonce="a" type="application/ld+json">' +
  JSON.stringify({'@graph': [{'@type': ['JobPosting'], title, datePosted: day}]}) + '</script>'
test('reads nested job metadata only for a matching title', () => {
  expect(publicationDetail(html,title)?.postedDate).toBe(day)
  expect(publicationDetail(html,'Other')).toBeNull()
})
test('recognizes an explicit date on a matching page', () => {
  expect(publicationDetail('',title,title+'\nDate posted:\n'+day)?.postedDate).toBe(day)
})
test.each(['Deadline: '+day, 'Posted on: 2026-02-30', 'Posting date: '+day+'\nDate posted: '+day,
  'Updated: '+day, 'Posted 2 days ago'])('rejects ambiguous publication evidence %s', line => {
  expect(publicationDetail('',title,title+'\n'+line)).toBeNull()
})

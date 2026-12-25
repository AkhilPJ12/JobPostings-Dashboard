import { wellsMetadata, datavantLocation, wellsDescription, cvsLocation, deloitteLocations, microsoftDetail, sameTitle, tiDescription, workdayLocation } from '@/lib/modules/ingestion/details'

it('compares normalized titles without losing technical distinctions', () => {
  expect(sameTitle('Data &amp; ML – Engineer', 'Data & ML - Engineer')).toBe(true)
  expect(sameTitle('C# Developer', 'C++ Developer')).toBe(false)
  expect(sameTitle(' ', ' ')).toBe(false)
})
it('extracts all US offices from the detail list, not the navigation', () => {
  const html = '<div class="article__header--locations"><div><p class="paragraph">Austin, TX, United States</p>' +
    '<p>Boston, MA, United States</p><p>Toronto, Canada</p><p>Austin, TX, United States</p></div></div><p>Other</p>'
  expect(deloitteLocations(html)).toBe('Austin, TX, United States; Boston, MA, United States')
  expect(deloitteLocations('')).toBe('')
})
it('uses real Workday locations instead of a count', () => {
  expect(workdayLocation({additionalLocations: ['Dallas, TX', 'Boston, MA', 'Dallas, TX']}, '3 locations'))
    .toBe('Dallas, TX; Boston, MA')
  expect(workdayLocation({location:' New York '},'New York')).toBe('New York')
  expect(workdayLocation({})).toBe('')
})
it('keeps Texas Instruments qualifications and strips page furniture', () => {
  expect(tiDescription('Title\nJOB DESCRIPTION\nDesign verification\nQUALIFICATIONS\nRTL\nApply Now\nFooter'))
    .toBe('Design verification\nQUALIFICATIONS\nRTL')
  expect(tiDescription('Loading')).toBe('')
})
it('extracts a dated Microsoft listing only from a matching, complete detail', () => {
  const title = 'Senior Software Engineer'
  const text = [title,'United States, WA, Redmond','Job number','123','Date posted','Dec 22, 2026',
    'Overview','Build distributed systems. '.repeat(16),'Similar jobs','Other position'].join('\n')
  expect(microsoftDetail(text,title)).toMatchObject({id:'123',posted:'Dec 22, 2026',department:''})
  expect(microsoftDetail(text,title)?.description).not.toContain('Other position')
  expect(microsoftDetail(text.split('Similar jobs')[0],title)?.description).toContain('distributed')
  for (const value of [text.replace(title,'Different'),text.replace('123','N/A'),
    text.replace('Date posted','Updated'),text.replace('United States, WA, Redmond',''),
    text.replace('Overview',''),text.replace(/Build.*\n/,'')]) {
    expect(microsoftDetail(value,title)).toBeNull()
  }
})

it('requires the same CVS job number and title before using location metadata', () => {
  const page = 'Engineer\nLocation:\nWork at Home, Texas, United States\nJob ID:\nR12\nDescription\n'
  expect(cvsLocation(page, 'R12', 'Engineer')).toBe('Work at Home, Texas, United States')
  expect(cvsLocation(page, 'R13', 'Engineer')).toBe('')
  expect(cvsLocation(page, 'R12', 'Nurse')).toBe('')
  expect(cvsLocation('Engineer\nJob ID:\nR12\nAvailable in 51 locations\nRemote:\nRemote/Hybrid', 'R12', 'Engineer')).toBe('Remote/Hybrid — 51 locations')
  expect(cvsLocation('Engineer\nJob ID:\nR12\nDescription\nLocation:\nOther, United States', 'R12', 'Engineer')).toBe('')
})

it('keeps the full Wells Fargo posting between the requisition and related jobs', () => {
  const content = 'About this role:\n' + 'engineering '.repeat(350).trim()
  const page = 'Menu\nR-13\nApply\n' + content + '\nSimilar Jobs\nOther'
  expect(wellsDescription(page, 'R-13')).toBe(content)
  expect(wellsDescription(page, 'R-14')).toBe('')
  expect(wellsDescription(page, '')).toBe('')
  expect(wellsDescription('R-13\nRole summary', 'R-13')).toBe('Role summary')
})

it('prefers the advertised Datavant location over its administrative office', () => {
  expect(datavantLocation('Galway, Ireland', 'Remote - United States')).toBe('Galway, Ireland')
  expect(datavantLocation(' ', 'Jackson, MS')).toBe('Jackson, MS')
})

it('reads long Wells Fargo locations and checks the detail URL against the requisition', () => {
  const location = 'CHARLOTTE BOSTON NEW YORK SAN FRANCISCO MINNEAPOLIS PHOENIX'
  const page = ['Engineer', 'Apply now', location, 'Technology', 'Full time', '21 Dec 2026', 'R-123', 'BOSTON'].join('\n')
  const url = 'https://www.wellsfargojobs.com/en/jobs/r-123/engineer/'
  expect(wellsMetadata(page,'Engineer',url)).toEqual({
    title:'Engineer',location,department:'Technology',timeType:'Full time',postedDate:'21 Dec 2026',jobId:'R-123',
  })
  expect(wellsMetadata(page, 'Engineer',url.replace('123','124'))).toBeNull()
  expect(wellsMetadata(page,'Manager',url)).toBeNull()
  expect(wellsMetadata(page,'Engineer','https://example.com/')).toBeNull()
})

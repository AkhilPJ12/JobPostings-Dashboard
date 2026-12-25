import { detailLocation, intuitLocation } from '@/lib/modules/ingestion/location'

it('prefers the employer detail location and skips navigation text', () => {
  expect(detailLocation(' Cupertino, California ', 'United States')).toBe('Cupertino, California')
  expect(detailLocation('Search Jobs', 'Mountain View, California')).toBe('Mountain View, California')
  expect(detailLocation(undefined, '', 's', 'Location')).toBe('')
})

it('uses Intuit locations beside the requisition, excluding nearby job suggestions', () => {
  const offices = 'Atlanta, Georgia; Charlotte, North Carolina; Frisco, Texas'
  const page = 'Search Jobs\nLocation New York, New York\nSales Engineer\nLocation ' + offices + '\nJob ID 24799\nApply Now'
  expect(intuitLocation(page, 'Atlanta, Georgia')).toBe(offices)
  expect(intuitLocation('Location New York, New York', 'Atlanta, Georgia')).toBe('Atlanta, Georgia')
})

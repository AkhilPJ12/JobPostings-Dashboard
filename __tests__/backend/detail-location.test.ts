import { detailLocation } from '@/lib/modules/ingestion/location'

it('prefers the employer detail location and skips navigation text', () => {
  expect(detailLocation(' Cupertino, California ', 'United States')).toBe('Cupertino, California')
  expect(detailLocation('Search Jobs', 'Mountain View, California')).toBe('Mountain View, California')
  expect(detailLocation(undefined, '', 's', 'Location')).toBe('')
})

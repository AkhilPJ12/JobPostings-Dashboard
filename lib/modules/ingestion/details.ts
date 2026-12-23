/** Compare titles after normalizing HTML entities, punctuation and whitespace. */
export function sameTitle(a: string, b: string) {
  const key = (s: string) => s.normalize('NFKC').toLowerCase().replace(/&amp;/g, '&')
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()
  return Boolean(key(a)) && key(a) === key(b)
}

export function workdayLocation(detail: {location?: string, additionalLocations?: string[]}, listed = '') {
  return [...new Set([detail.location, ...(Array.isArray(detail.additionalLocations) ? detail.additionalLocations : []), listed]
    .map(value => typeof value === 'string' ? value.trim() : '').filter(value => value && !/^\d+ locations?$/i.test(value)))].join('; ')
}

export function deloitteLocations(html: string) {
  const group = html.match(/<div[^>]+class="[^"]*article__header--locations[^"]*"[^>]*>([\s\S]*?)<\/div>/i)
  if (!group) return ''
  return [...new Set(Array.from(group[1].matchAll(/<p\b[^>]*>([^<]*)<\/p>/gi),
    m => m[1].trim()).filter(x => x.endsWith('United States')))].join('; ')
}

export function tiDescription(text: string) {
  const body = text.split(/\n\s*job description\s*\n/i)[1] || ''
  return body.split(/\n\s*(?:apply now|job info|about us)\s*\n/i)[0].trim()
}

export function microsoftDetail(text: string, title: string) {
  const lines = text.split('\n').map(s => s.trim())
  const field = (key: string) => {
    const index = lines.indexOf(key)
    return index < 0 ? '' : lines[index + 1] || ''
  }
  const id = field('Job number')
  const posted = field('Date posted')
  const index = lines.findIndex(line => sameTitle(line, title))
  const location = lines[index + 1]
  const start = lines.indexOf('Overview')
  const end = lines.findIndex((s,i) => i > start && /^(?:Apply now|Similar jobs|Other jobs|Equal employment opportunity)$/i.test(s))
  if (index < 0 || !/^\d+$/.test(id) || !posted || !location || start < 0) return null
  const description = lines.slice(start, end < 0 ? undefined : end).join('\n').trim()
  return description.length >= 300 ? {id, posted, location, description, department: field('Discipline')} : null
}

export function cvsLocation(text: string, id: string, title: string) {
  const header = text.split(/\nDescription\s*\n/i)[0]
  if (header.match(/Job ID:\s*(R\d+)\b/i)?.[1] !== id ||
      !header.split('\n').some(line => sameTitle(line, title))) return ''
  const single = header.match(/^Location:\s*\n([^\n]+United States)\s*$/im)
  if (single) return single[1].replace(/\s+/g, ' ')
  const count = header.match(/^Available in (\d+) locations$/im)
  const mode = header.match(/^Remote:\s*\n(Remote(?:\/Hybrid)?|Hybrid)$/im)
  return count && mode ? mode[1] + ' — ' + count[1] + ' locations' : ''
}

export function wellsDescription(body: string, id: string) {
  if (!/^R-\d+$/i.test(id)) return ''
  const lines = body.split('\n').map(line => line.trim())
  const index = lines.findIndex(line => line.toUpperCase() === id.toUpperCase())
  if (index < 0) return ''
  const tail = lines.slice(index + 1)
  const start = tail.findIndex(line => /^(job description|why wells fargo|about this role|in this role|wells fargo is seeking)/i.test(line))
  const end = tail.findIndex((line, i) => /^(similar jobs|related jobs|share this job|recently viewed jobs|apply now|back to search results)$/i.test(line) && i > Math.max(start, 0))
  return tail.slice(Math.max(0, start), end < 0 ? undefined : end).join('\n').trim()
}

// Greenhouse office assignments can differ from the advertised location.
export function datavantLocation(location: string, offices: string) {
  return location.trim() || offices.trim()
}

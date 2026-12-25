/** Prefer a job-specific field over listing text and navigation labels. */
export function detailLocation(...values: (string | undefined)[]) {
  for (const value of values) {
    const text = value?.trim()
    if (text && !/^(?:search jobs|locations?|s)$/i.test(text)) return text
  }
  return ''
}

// The first location span on Intuit pages may belong to a recommended role.
export function intuitLocation(body: string, structured: string) {
  const field = body.match(/^Location[ \t]+([^\n]+)\s*\nJob ID\s+\d+\b/im)?.[1]
  return detailLocation(field, structured)
}

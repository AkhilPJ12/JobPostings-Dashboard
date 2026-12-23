/** Prefer a job-specific field over listing text and navigation labels. */
export function detailLocation(...values: (string | undefined)[]) {
  for (const value of values) {
    const text = value?.trim()
    if (text && !/^(?:search jobs|locations?|s)$/i.test(text)) return text
  }
  return ''
}

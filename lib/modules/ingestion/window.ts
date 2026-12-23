/** Fourteen UTC calendar dates, including today. */
export function postingWindow(now = Date.now()) {
  return {
    today: new Date(now).toISOString().slice(0, 10),
    first: new Date(now - 13 * 86400000).toISOString().slice(0, 10),
  }
}

export function currentPosting(day: string, end?: string | null, window = postingWindow()) {
  return /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day &&
    day >= window.first && day <= window.today && (!end || end >= window.today)
}

import { collectBoard } from './collect-board'
import { boards, type BoardName } from '../lib/modules/ingestion/boards'
import { getSourceFailures, resetSourceFailures } from '../lib/modules/ingestion/health'
async function sample() {
  let workdayLimited = false
  for (const name of Object.keys(boards) as BoardName[]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
    if (workdayLimited && boards[name].startsWith('workday/')) {
      console.warn(name, 'deferred after rate limit')
      continue
    }
    resetSourceFailures()
    try {
      const { jobs, fetched, details } = await collectBoard(name, 0, true)
      console.log(
        JSON.stringify({ name, fetched, details, eligible: jobs.length, errors: getSourceFailures() }),
      )
      if (getSourceFailures().length) process.exitCode = 1
    } catch (e) {
      if (boards[name].startsWith('workday/') && String(e).includes('429')) workdayLimited = true
      console.error(name, String(e).slice(0, 320))
      process.exitCode = 1
    }
  }
}
export const completed = sample()

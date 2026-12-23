import { boards, type BoardName } from '../lib/modules/ingestion/boards'
import { collectBoard } from './collect-board'
import { getCompany, upsertJobsBatch, withScraperRun } from './scraper-utils'

const name = process.argv[2] as BoardName
if (!Object.hasOwn(boards, name)) throw new Error('Unknown board')
withScraperRun(name, async () => {
  const company = await getCompany(name)
  const { jobs, fetched, details } = await collectBoard(name, company.id)
  console.log(name, { fetched, details, eligible: jobs.length })
  await upsertJobsBatch(jobs)
}).catch((error) => {
  console.error(error)
  process.exitCode = 1
})

import { sameTitle, workdayWorkMode } from '../lib/modules/ingestion/details'
import { parseJobPosting } from '../lib/modules/ingestion/adapters/job-posting'
import { z } from 'zod'
import { boards, boardUrl, type BoardName } from '../lib/modules/ingestion/boards'
import { routeRole } from '../lib/modules/ingestion/domains'
import { fetchSource, SourceBlockedError } from '../lib/modules/ingestion/http'
import { noteSourceFailure } from '../lib/modules/ingestion/health'
import {
  type DbJob,
  cleanHtml,
  truncateField,
  US_STATE_NAMES,
  US_STATE_CODES,
  parseRelativePostedDate,
} from './scraper-utils'

const text = z.string().trim().min(1)
const id = z.union([text, z.number()]).transform(String)
const link = text.url().regex(/^https:\/\//)
const gh = z.object({
  id,
  title: text,
  absolute_url: link,
  content: z.string().nullable(),
  first_published: text.nullable(),
  location: z.object({ name: z.string() }),
  offices: z.array(z.object({ location: z.string().nullable() })),
  departments: z.array(z.object({ name: text })),
})
const ashby = z.object({
  id,
  title: text,
  jobUrl: link,
  descriptionPlain: z.string(),
  location: text,
  address: z
    .object({ postalAddress: z.object({ addressCountry: z.string().nullish() }).nullish() })
    .nullish(),
  isListed: z.boolean(),
  publishedAt: text,
  department: z.string().nullish(),
  team: z.string().nullish(),
  employmentType: z.string().nullish(),
  workplaceType: z.string().nullish(),
})
const lever = z.object({
  id,
  text,
  hostedUrl: link,
  descriptionPlain: z.string(),
  country: z.string().nullish(),
  workplaceType: z.string().nullish(),
  categories: z.object({ location: text, team: z.string().optional(), commitment: z.string().nullish() }),
  lists: z.array(z.object({ text: z.string(), content: z.string() })),
})
const wd = z.object({
  total: z.number().int().nonnegative(),
  jobPostings: z.array(
    z.object({
      title: text,
      externalPath: text.regex(/^\/job\//),
      postedOn: z.string().optional(),
    }),
  ),
})
const wdInfo = z.object({
  jobPostingInfo: z.object({
    jobReqId: text,
    title: text,
    externalUrl: link,
    location: text,
    startDate: text,
    jobDescription: text,
    country: z.object({ descriptor: text }).nullish(),
    endDate: text.nullish(),
    timeType: z.string().nullish(),
    remoteType: z.string().nullish(),
  }),
})
const oracle = z.object({
  items: z
    .array(
      z.object({
        requisitionList: z.array(
          z.object({
            Id: id,
            Title: text,
            PrimaryLocationCountry: z.string().nullish(),
            PrimaryLocation: text,
            PostedDate: text,
            PostingEndDate: text.nullish(),
          }),
        ),
      }),
    )
    .nonempty(),
})
const oracleInfo = z.object({
  items: z.array(z.object({ Id: id, ExternalDescriptionStr: text,
    ExternalResponsibilitiesStr: z.string().nullish(), ExternalQualificationsStr: z.string().nullish(),
    ExternalPostedEndDate: text.nullish(), Category: text.nullish() })).nonempty(),
})

class SourceStatusError extends Error {}

function usOffice(location: string) {
  if (/\b(US|USA|United States( of America)?)$/i.test(location)) return true
  const state = location.split(/, | - /).pop()!
  return (
    (US_STATE_NAMES.has(state) && state !== 'Georgia') ||
    (location.includes(', ') && US_STATE_CODES.has(state))
  )
}

export async function collectBoard(
  name: BoardName,
  companyId: number,
  sample = false,
  request = fetchSource,
) {
  const [kind, tenant, site] = boards[name].split('/')
  const home = boardUrl(name)
  const today = new Date().toISOString().slice(0, 10)
  const minimum = new Date(Date.parse(today) - 13 * 86400000).toISOString().slice(0, 10)
  const jobs = new Map<string, DbJob>()
  const prefix = name.toLowerCase().replace(/[^a-z0-9]/g, '')
  // Use the tenant's country facet and still check each returned detail.
  const usa = ['bc33aa3152ec42d4995f4791a106ed09']
  const appliedFacets = name === 'Visa' ? { locationCountry: usa }
    : name === 'Salesforce' ? { 'CF_-_REC_-_LRV_-_Job_Posting_Anchor_-_Country_from_Job_Posting_Location_Extended': usa }
    : {}
  let fetched = 0,
    details = 0
  async function read(url: string, body?: object) {
    const headers = { Accept: 'application/json', 'Accept-Language': 'en-US' }
    const response = await request(
      url,
      body
        ? { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : { headers },
    )
    if (!response.ok) throw new SourceStatusError(name + ' HTTP ' + response.status)
    return response.json()
  }
  function add(
    key: string,
    title: string,
    location: string,
    description: string,
    url: string,
    date?: string | null,
    dept?: string | null,
    end?: string | null,
    jobType?: string | null,
    workMode?: string | null,
    provenance: 'source' | 'first_seen' = 'source',
  ) {
    if (!date) return
    const day = date.slice(0, 10)
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day)))
      throw new Error('Invalid source date')
    if (day < minimum || day > today || (end && end.slice(0, 10) < today)) return
    const content = cleanHtml(cleanHtml(description))
    if (!routeRole(title, dept || '', content)) return
    if (!content) {
      noteSourceFailure('Missing description')
      return
    }
    const external = prefix + '_' + (name === 'Salesforce' ? key.toLowerCase() : key)
    jobs.set(external, {
      company_id: companyId,
      external_job_id: external,
      title: truncateField(title),
      location: truncateField(location),
      department: dept || '',
      posted_date: day,
      end_date: end?.slice(0, 10) || null,
      sourceDateProvenance: provenance,
      structuredSourceFields: { department: dept ? truncateField(dept) : null,
        location_type: workdayWorkMode(workMode) },
      sourceHints: { employmentType: jobType || '' },
      description: content,
      job_url: url,
      location_type: null,
      employment_type: null,
      summary: '',
      required_qualifications: [],
      preferred_qualifications: [],
      pay_range: '',
      security_clearance: 'N/A',
      h1b_sponsorship: 'N/A',
      is_active: true,
    })
  }
  if (kind === 'greenhouse') {
    const rows = z
      .object({ jobs: z.array(gh) })
      .parse(await read('https://boards-api.greenhouse.io/v1/boards/' + tenant + '/jobs?content=true')).jobs
    fetched = rows.length
    for (const j of rows) {
      const locations = j.offices.map((o) => o.location || '').filter(usOffice)
      if (!locations.length && !usOffice(j.location.name)) continue
      add(
        j.id,
        j.title,
        j.location.name || locations.join('; '),
        j.content || '',
        j.absolute_url,
        j.first_published,
        j.departments.map((d) => d.name).join(' / '),
      )
    }
  } else if (kind === 'ashby') {
    const rows = z
      .object({ jobs: z.array(ashby) })
      .parse(await read('https://api.ashbyhq.com/posting-api/job-board/' + tenant)).jobs
    fetched = rows.length
    for (const j of rows)
      if (j.isListed && j.address?.postalAddress?.addressCountry === 'United States')
        add(j.id, j.title, j.location, j.descriptionPlain, j.jobUrl, j.publishedAt, j.department || j.team, null, j.employmentType, j.workplaceType)
  } else if (kind === 'lever') {
    const rows = z.array(lever).parse(await read('https://api.lever.co/v0/postings/' + tenant + '?mode=json'))
    fetched = rows.length
    for (const j of rows) {
      if (j.country !== 'US' || !routeRole(j.text, j.categories.team, j.descriptionPlain)) continue
      if (sample && details >= 3) break
      if (j.hostedUrl !== home + '/' + j.id) throw new Error('Unexpected Lever detail link')
      const response = await request(j.hostedUrl)
      details++
      if (!response.ok) throw new Error(name + ' detail HTTP ' + response.status)
      const posting = parseJobPosting(await response.text())
      if (posting && !sameTitle(posting.title, j.text)) {
        noteSourceFailure('Lever detail does not match its listing')
        continue
      }
      add(j.id, j.text, j.categories.location,
        posting?.descriptionHtml || [j.descriptionPlain, ...j.lists.flatMap((l) => [l.text, l.content])]
          .join('\n'), j.hostedUrl, posting?.postedDate || today, j.categories.team, null, j.categories.commitment, j.workplaceType,
        posting?.postedDate ? 'source' : 'first_seen')
    }
  } else {
    const root =
      'https://' +
      tenant +
      (kind === 'oracle'
        ? '/hcmRestApi/resources/latest/recruitingCEJobRequisition'
        : '.myworkdayjobs.com/wday/cxs/' + tenant.split('.')[0] + '/' + site)
    const seen = new Set<string>()
    let expected = 0
    try {
    for (let offset = 0; ; offset += 20) {
      if (offset >= 4000 || details >= 500) {
        noteSourceFailure('Listing or detail budget reached')
        break
      }
      const before = seen.size
      if (kind === 'oracle') {
        const page = oracle.parse(
          await read(
            root +
              's?onlyData=true&expand=requisitionList.workLocation&finder=findReqs;siteNumber=' +
              site +
              ',limit=20,offset=' +
              offset +
              ',sortBy=POSTING_DATES_DESC',
          ),
        ).items[0].requisitionList
        fetched += page.length
        for (const j of page) {
          if (seen.has(j.Id)) continue
          seen.add(j.Id)
          if (j.PrimaryLocationCountry !== 'US' || j.PostedDate < minimum || !routeRole(j.Title)) continue
          const info = oracleInfo.parse(
            await read(
              root +
                'Details?onlyData=true&finder=ById;Id=' +
                encodeURIComponent(j.Id) +
                ',siteNumber=' +
                site,
            ),
          ).items[0]
          if (info.Id !== j.Id) throw new Error('Mismatched Oracle detail')
          details++
          add(
            j.Id,
            j.Title,
            j.PrimaryLocation,
            [info.ExternalDescriptionStr, info.ExternalResponsibilitiesStr, info.ExternalQualificationsStr]
              .filter(Boolean).join('\n'),
            home + '/job/' + j.Id,
            j.PostedDate,
            info.Category,
            j.PostingEndDate || info.ExternalPostedEndDate,
          )
        }
        if (page.length && seen.size === before) throw new Error('Repeated listing page')
        if (page.length < 20 || page.every((j) => j.PostedDate < minimum)) break
      } else {
        const page = wd.parse(
          await read(root + '/jobs', { limit: 20, offset, appliedFacets, searchText: '' }),
        )
        // Workday returns total=0 on subsequent pages on some tenants.
        if (!offset) expected = page.total
        if (!page.jobPostings.length && offset < expected)
          throw new Error('Empty page before reported total')
        fetched += page.jobPostings.length
        for (const j of page.jobPostings) {
          if (seen.has(j.externalPath)) continue
          seen.add(j.externalPath)
          if (
            !routeRole(j.title) ||
            /30\+/.test(j.postedOn || '') ||
            (parseRelativePostedDate(j.postedOn) || today) < minimum
          )
            continue
          const info = wdInfo.parse(await read(root + j.externalPath)).jobPostingInfo
          details++
          if (
            !/^United States( of America)?$/.test(info.country?.descriptor || '') ||
            /^international$/i.test(info.location)
          )
            continue
          add(
            info.jobReqId,
            info.title,
            info.location,
            info.jobDescription,
            info.externalUrl,
            info.startDate,
            null,
            info.endDate,
            info.timeType,
            info.remoteType,
          )
        }
        if (page.jobPostings.length && seen.size === before) throw new Error('Repeated listing page')
        if (offset + page.jobPostings.length >= expected) break
        if (page.jobPostings.length !== 20) throw new Error('Unexpected page size')
      }
      if (sample) break
    }
    } catch (error) {
      // Keep what was read before a company stopped answering. The run stays partial.
      const stopped = error instanceof SourceBlockedError || error instanceof SourceStatusError
      if (!stopped || sample || !jobs.size) throw error
      noteSourceFailure(error.message)
    }
  }
  if (!fetched) throw new Error('Unexpected empty board. Check the configured tenant.')
  return { jobs: [...jobs.values()], fetched, details }
}

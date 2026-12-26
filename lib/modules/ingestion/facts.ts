import type { EmploymentType } from './source-payload'

/**
 * Facts that a posting states outright in its title or description.
 * Anything vague, conditional or contradictory stays unknown.
 */
export interface StatedFacts {
  employment_type: EmploymentType | null
  h1b_sponsorship: 'Yes' | 'No' | null
  security_clearance: 'Yes' | 'No' | null
}

/** One value when every statement agrees, otherwise nothing. */
function agreed<T>(values: Set<T>): T | null {
  return values.size === 1 ? [...values][0] : null
}

function sentences(text: string) {
  return text
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/[’‘]/g, "'")
    .replace(/\bU\.\s?S\.(?:\s?A\.)?/g, 'US')
    .replace(/\b(e\.g|i\.e|etc|incl)\./gi, '$1')
    .split(/(?<=[.!?;])\s+|\s*[\n•]+\s*/)
    .map((sentence) => sentence.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

// Map a company's own job type label, such as "FullTime" or "Regular Full-Time".
export function employmentType(value: string | null | undefined): EmploymentType | null {
  const label = (value || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase()
  if (/\b(intern|interns|internship|co op|coop|student)\b/.test(label)) return 'Internship'
  if (/\b(contract|contractor|temporary|temp|fixed term|contingent|seasonal)\b/.test(label)) return 'Contract'
  const full = /\bfull ?time\b/.test(label)
  const part = /\bpart ?time\b/.test(label)
  return full === part ? null : full ? 'Full-time' : 'Part-time'
}

const kind = '(full[- ]?time|part[- ]?time|contract|temporary|internship)'
const typeStatements = [
  new RegExp(`\\b(?:employment|job|position|worker|schedule|time|work|role) (?:type|status|schedule)\\s?[:\\-–]\\s?(?:regular |permanent |exempt |salaried )?[,/ ]{0,2}${kind}\\b`, 'i'),
  new RegExp(`\\bthis (?:is an? |is |will be an? |)(?:[\\w-]+,? ){0,3}?${kind},? (?:[\\w-]+,? ){0,3}(?:role|position|job|opportunity|assignment)\\b`, 'i'),
]
// Some sources put the job type on a line of its own, such as "Full time" or "Full Time: 8 AM to 4 PM".
const typeLine = new RegExp(`^(?:regular )?${kind}(?:$|\\s?:| (?:role|position|job|opportunity)\\b)`, 'i')

function statedType(title: string, text: string): EmploymentType | null {
  if (/\b(interns?|internships?|co-?op)\b/i.test(title)) return 'Internship'
  if (/[([]\s*(contract|temporary)\s*[)\]]|\b(contract|temporary)$/i.test(title)) return 'Contract'
  const titled = title.match(/\b(?:full|part)[- ]time\b/i)
  if (titled) return employmentType(titled[0])
  const flat = text.replace(/[ \t\r\n]+/g, ' ')
  const found = new Set<EmploymentType>()
  for (const line of text.split(/\n/)) {
    const match = line.trim().match(typeLine)
    if (match) found.add(employmentType(match[1])!)
  }
  for (const pattern of typeStatements) {
    const match = flat.match(pattern)
    if (match) found.add(employmentType(match[1])!)
  }
  return agreed(found)
}

const immigration =
  /\b(visas?|immigration|h-?1b|work (?:authori[sz]ation|permits?|sponsorship)|employment[- ](?:based )?(?:authori[sz]ation|sponsorship)|authori[sz]ed to work|work in the (?:US|United States))\b/i
const refusal =
  /\b(no|not|never|cannot|unable|unavailable|ineligible|without|neither)\b|n't\b/i
const offer =
  /\b(?:do|does|will|can|able to|happy to|open to|willing to|offers?|provides?)\s+(?:(?:provide|offer|consider|support)\s+)?(?:(?:visa|immigration|employment|work|h-?1b|and|or|relocation|full|a)\s+){0,4}sponsor(?:ship|s)?\b|\bsponsorship (?:is |are |will be )?(?:available|offered|provided)\b|\bsponsor(?:s)? (?:work |employment |h-?1b )?visas\b/i

function statedSponsorship(lines: string[]): 'Yes' | 'No' | null {
  const found = new Set<'Yes' | 'No'>()
  for (const line of lines) {
    // Application questions and conditional promises are not a policy.
    if (/\?$/.test(line)) continue
    if (/\bUS citizenship (?:is |status is )?(?:required|mandatory)\b|\b(?:must (?:be|have)|selected (?:must )?be) (?:an? )?US citizen(?:ship)?\b(?! or\b|,|\/| \()/i.test(line)) {
      found.add('No')
      continue
    }
    if (!/\bsponsor(?:s|ship|ed|ing)?\b/i.test(line)) continue
    if (/\bclearance\b/i.test(line) && !immigration.test(line)) continue
    if (/\b(may|might|case[- ]by[- ]case|depend\w*|guarantee\w*|(?:every|all) (?:roles?|positions?|candidates?|cases?))\b/i.test(line)) continue
    const about = immigration.test(line) || /\bsponsorship\b.{0,40}\b(this|the) (?:role|position|job)\b|\b(this|the) (?:role|position|job)\b.{0,60}\bsponsorship\b|\b(?:need for|requir\w+|not eligible for) (?:[\w-]+ ){0,4}sponsorship\b/i.test(line)
    if (!about) continue
    if (refusal.test(line)) found.add('No')
    else if (offer.test(line) && !/\b(requir\w+|need)\b/i.test(line)) found.add('Yes')
  }
  return agreed(found)
}

const clearance =
  /\b(?:security|secret|government|dod|doe|federal|personnel|ts|q|l|active|interim|required)[ -](?:[\w/()-]+ ){0,3}clearances?\b|\bts\/sci\b|\btop secret\b|\bpolygraph\b|\bpublic trust\b/i
const optional =
  /\b(prefer\w*|plus|desir\w*|nice[- ]to[- ]have|bonus|ideal\w*|advantage\w*|helpful|asset|may|might|some|certain|if|where|whether|regardless)\b/i
const softHeading = /^(?:[\w'’& /-]+ )?(preferred|desired|nice[- ]to[- ]have|bonus|good to have|additional|pluses|stand out|even better)\b/i
const heading = /\b(required?|requirements?|minimum|basic|qualifications?|responsibilities|about|benefits|compensation|pay|salary|who you are|what you|you will|the role|clearance)\b/i

function statedClearance(title: string, lines: string[]): 'Yes' | 'No' | null {
  if (clearance.test(title)) return 'Yes'
  const found = new Set<'Yes' | 'No'>()
  let soft = false
  for (const line of lines) {
    if (line.length < 70 && !/[.;]$/.test(line) && !clearance.test(line)) {
      if (softHeading.test(line)) soft = true
      else if (heading.test(line)) soft = false
    }
    // Skip questions and bare headings such as "Security Clearance:".
    if (/\?$/.test(line) || /^(?:security )?clearances?(?: requirements?| level)?\s?:?$/i.test(line)) continue
    if (/\b(?:no|not require\w* an?y?|without an?y?) (?:[\w/-]+ ){0,3}clearance\b|\bclearances? (?:is|are) not (?:required|needed|necessary)\b/i.test(line)) {
      found.add('No')
      continue
    }
    const firm = /\b(must|non-negotiable|requires that)\b/i.test(line)
    if (!clearance.test(line) || (!firm && (soft || optional.test(line)))) continue
    if (line.length < 100 || /\b(active|current\w*|must|requir\w*|obtain\w*|maintain\w*|hold|possess\w*|eligib\w*)\b/i.test(line))
      found.add('Yes')
  }
  return agreed(found)
}

export function statedFacts(title: string, description: string | null | undefined): StatedFacts {
  const text = description || ''
  const lines = sentences(text)
  return {
    employment_type: statedType(title, text),
    h1b_sponsorship: statedSponsorship(lines),
    security_clearance: statedClearance(title, lines),
  }
}

import vocabulary from '../../../docs/job-fields/taxonomy.json'

type Category = keyof typeof vocabulary
type Rule = [Category, RegExp, string]
const rules: Rule[] = [
  [
    'Product Management',
    /\b(product (operations manager|strategy|manager|owner|lead|director|management)|director (of )?product|head of product)\b/i,
    'Product Strategy',
  ],
  [
    'Design & UX',
    /\b(ux|ui designer|user experience|product design(er)?|interaction design)\b/i,
    'Product Design',
  ],
  [
    'IT & Business Systems',
    /\b(technical systems support|it lab tech|technology support|workday integrations?|finance systems integration|it general controls|erp|sap|oracle (cloud|scm|hcm|financials)|servicenow|salesforce (developer|admin\w*)|business systems?|enterprise applications?|wms|digital tools engineer|endpoint systems?|operational technology|ot technician|it (operations|support|specialist|analyst|manager|engineer)|help desk|desktop support|system[s]? admin\w*)\b/i,
    'Enterprise Applications',
  ],
  [
    'Cybersecurity',
    /\b(ai security|technology risk and controls|security grc|cyber\w*|devsecops|security systems engineer|information security|application security|security (engineer\w*|architect|analyst|operations)|infosec|penetration test\w*|identity and access)\b/i,
    'Security Engineering',
  ],
  [
    'Quality Engineering',
    /\b(quality engineering|sdet|qa engineer|quality assurance engineer|test automation|software (test|quality)|test engineer|validation engineer|verification engineer)\b/i,
    'Quality Assurance',
  ],
  [
    'Hardware & Embedded',
    /\b(hardware|avionics|signal processing engineer|dsp engineer|antenna engineer|chip (?:packaging|design)|firmware|asic|fpga|embedded systems?|embedded software|embedded engineer|silicon|rfic|mmic|pcba?|gnc engineer|microelectronics|circuit design|ic engineer|robotics|electrical engineer\w*|rtl design)\b/i,
    'Hardware Design',
  ],
  [
    'AI & Machine Learning',
    /\b(applied ai|ai\/ml|machine learning|artificial intelligence|genai|generative ai|mlops|computer vision|nlp|deep learning|(?:ai|ml) (?:research\w*|scientist|engineer\w*|developer)|research engineer)\b/i,
    'ML Engineering',
  ],
  [
    'Data & Analytics',
    /\b(business analytics|quant analytics|full[ -]?stack analyst|data (?:platform|analytic\w*|analyst|scien\w*|engineering|engineer|architect|warehouse|governance)|database|business intelligence|analytics engineer|bi developer)\b/i,
    'Data Analytics',
  ],
  [
    'Solutions Engineering',
    /\b(solutions? (?:architect\w*|engineer\w*)|support engineer|customer engineer|forward deployed engineer|sales engineer|developer relations)\b/i,
    'Solutions Architecture',
  ],
  [
    'Software Engineering',
    /\b(system[s]? development engineer|application architect|software|hypervisor engineer|founding engineer|web design engineer|c\+\+ engineer|algorithm engineer|developer|programmer|back[ -]?end|front[ -]?end|full[ -]?stack|mobile engineer|ios engineer|android engineer|swe|web engineer|application developer)\b/i,
    'Software Development',
  ],
  [
    'Cloud & Infrastructure',
    /\b(network development engineer|sre|incident management engineer|devops|kubernetes|siteops|site reliability|infrastructure engineer\w*|platform engineer\w*|network deployment technician|infra[ -]delivery install technician|network (?:admin\w*|engineer\w*|architect)|cloud (?:engineer\w*|architect|operations)|data cent(?:er|re) technician)\b/i,
    'Cloud Engineering',
  ],
  [
    'Supply Chain',
    /\b(supply chain|carrier relations engineer|bom analyst|supplier quality|supplier development|inventory control|material flow|logistics|procurement|(?:demand|materials?|inventory|supply|production|transportation) plann\w*|sourcing|buyer|inventory (analyst|manager)|s&op)\b/i,
    'Supply Chain Operations',
  ],
]
// Common technical titles that name no specialty the rules above know. They are
// checked last, so they never change the category of a more specific title.
const broadRules: Rule[] = [
  [
    'Cybersecurity',
    /\b(security research\w*|(?:network|cloud|product|platform|app|ai) (?:and app )?security\b.*\b(?:architect|engineer|specialist|consultant|manager)|incident respon(?:se|der)|threat (?:analy\w*|intel\w*|hunt\w*|detection|investigator)|vulnerability|digital forensics)\b/i,
    'Security Operations',
  ],
  [
    'Hardware & Embedded',
    /\b(?:rtl|soc|dft|sram|analog|digital ic|mixed[- ]signal|physical design|power integrity|gpu|dram|rf|wireless|antenna|optics|satellite|circuit|semiconductor)\b.*\b(?:engineer|architect)\b|\b(?:hw dev|controls?(?: systems?)?|automation controls?) engineer\b/i,
    'Hardware Design',
  ],
  [
    'AI & Machine Learning',
    /\b(?:ai|ml|aiml|machine intelligence)\b.*\b(?:architect\w*|engineer\w*|consultant|analyst|resident)\b/i,
    'ML Engineering',
  ],
  [
    'Data & Analytics',
    /\b(business analyst|business intel engineer|quant(?:itative)? (?:research\w*|develop\w*|analyst|model\w*|trad\w*|strateg\w*)|databricks engineer|(?:advanced|decision|product|marketing) analytics|decision scientist)\b/i,
    'Data Analytics',
  ],
  [
    'Solutions Engineering',
    /\b(solutions? consultant|technical (?:account manager|architect|consultant|support \w+|delivery consultant|marketing engineer)|tech support|escalation engineer|integration (?:engineer|consultant|architect)|implementation engineer|crm architect|salesforce\b.*\b(?:architect|engineer|consultant))\b/i,
    'Implementation',
  ],
  [
    'Cloud & Infrastructure',
    /\b(systems? engineer|systems? engineering (?:manager|lead)|(?:linux|unix|windows|virtualization)\b.*\bengineer|network dev engineer|(?:infrastructure|network)\b.*\barchitect|data cent(?:er|re) (?:[\w-]+ ){1,3}technician)\b/i,
    'Cloud Engineering',
  ],
  [
    'Software Engineering',
    /\b(member of technical staff|technical lead|(?:principal|staff|founding) engineer|(?:enterprise|technology|platform|systems?) architect|automation engineer|(?:kernel|performance|compiler|graphics|framework|release|build|tools|sys dev) engineer)\b/i,
    'Software Development',
  ],
]
// A technical word after one of these describes the team, not the job.
const otherWork =
  /\b(program manag\w*|project manag\w*|program analyst|business development|sales|marketing manager|partner|coordinator|financ\w*|tax|treasury|audit\w*|policy|sourcer|construction|manufacturing|facilities|chief engineer|mechanical|structural)\b/i
const tags: [RegExp, string][] = [
  [/full[ -]?stack(?! analyst)/i, 'Full-stack'],
  [/front[ -]?end/i, 'Front-end'],
  [/back[ -]?end/i, 'Back-end'],
  [/\b(mobile|android|ios)\b/i, 'Mobile'],
  [/\b(genai|generative ai|llms?)\b/i, 'GenAI'],
  [/computer vision/i, 'Computer Vision'],
  [/\bnlp\b/i, 'NLP'],
  [/mlops/i, 'MLOps'],
  [/ci\/cd/i, 'CI/CD'],
  [/\b(erp|sap|oracle scm)\b/i, 'ERP'],
  [/\b(asic|silicon|fpga)\b/i, 'Semiconductors'],
  [/data engineer/i, 'Data Engineering'],
  [/data scien/i, 'Data Science'],
  [/data lake/i, 'Data Platforms'],
  [/demand plann/i, 'Demand Planning'],
  [/sourc(ing|er)/i, 'Strategic Sourcing'],
  [/procurement/i, 'Procurement'],
  [/logistics/i, 'Logistics Planning'],
  [/supply chain analyst/i, 'Supply Chain Analytics'],
  [/technical product/i, 'Technical Product'],
  [/\bai product/i, 'AI Product'],
  [/\bux research/i, 'UX Research'],
]
const exclude =
  /\b(hr business advisor|human resources business partner|financial reporting|assembly technician|production technician|propulsion technician|integration technician|prefabrication technician|maintenance technician|counsel|attorney|lawyer|paralegal|nurse|physician|pharmacist|patient care|medical cod\w*|medical assistant|clinical (?:specialist|therapist)|accountant|accounting|recruiter|talent acquisition|account executive|sales (representative|manager)|warehouse (associate|worker|operator)|picker|packer|truck driver|delivery driver|material handler|equipment operator|physical security|security guard)\b/i
export function routeRole(title: string, department = '', description = '') {
  const role = title.replace(/\s+/g, ' ').trim()
  if (!role || exclude.test(role)) return null
  // Determine what the employee does before considering the product or team.
  const responsibilities =
    description.match(/(?:you will|responsibilities|your role)\s*:?\s*([\s\S]{1,500})/i)?.[1] ?? ''
  const primary = role.split(/\s+(?:for|supporting)\s+|[,–—]/i)[0]
  const match = (s: string) => rules.find(([, pattern]) => pattern.test(s))
  const science =
    /\b(applied|research) scientist\b/i.test(role) &&
    /machine learning|artificial intelligence|neural networks|(?:large )?language models|foundation models|computer vision|reinforcement learning|algorithms/i.test(description)
  const technicalProgram = /technical program manager/i.test(primary) &&
    /software|cloud|aws|engineering|data platform|infrastructure|machine learning/i.test(role + ' ' + description)
  const engineeringManager = /engineering manager/i.test(primary) &&
    /software (?:engineer\w*|develop\w*|systems?|teams?)|distributed systems|back[- ]?end|front[- ]?end|full[- ]?stack|microservices|cloud (?:services|infrastructure|platform)/i.test(description)
  const rule =
    match(primary) ??
    (science ? match('machine learning') : undefined) ??
    match(role) ??
    (technicalProgram ? match('product management') : undefined) ??
    (engineeringManager ? match('software') : undefined) ??
    (/^(?:associate )?(?:account engineer|compliance analyst)$/i.test(primary)
      ? match(department)
      : undefined) ??
    (/^(?:(?:associate|senior|sr\.?|staff|lead|principal|junior) )?(?:engineer|architect|analyst|consultant|scientist)(?: [iv]+)?$/i.test(primary) &&
    /\b(build|develop|design|implement|maintain|forecast|analyze|manage)\w*\b/i.test(responsibilities)
      ? (match(responsibilities) ?? match(department))
      : undefined) ??
    (otherWork.test(primary) ? undefined : broadRules.find(([, pattern]) => pattern.test(role)))
  if (!rule) return null
  const [category, , fallback] = rule
  const domainTags = tags.filter(([re]) => re.test(role)).map(([, tag]) => tag)
  if (!domainTags.some((tag) => vocabulary[category].includes(tag))) domainTags.unshift(fallback)
  return { category, tags: domainTags }
}

// Use explicit levels first. A product manager is not necessarily a people manager.
export function roleLevel(title: string, description: string) {
  if (/\b(intern(ship)?|co-op)\b/i.test(title)) return 'Intern'
  if (/\b(new grad(uate)?|entry[ -]level)\b/i.test(title)) return 'New Grad / Entry'
  if (/\b(vice president|vp|chief (?:technology|information|product) officer)\b/i.test(title))
    return 'Executive'
  if (/\b(director|head of)\b/i.test(title)) return 'Director / Head'
  if (/\bmanager\b/i.test(title) && /manage (?:a |the )?team|direct reports/i.test(description))
    return 'Manager'
  if (/\b(staff|principal|distinguished)\b/i.test(title)) return 'Staff / Principal'
  if (/\b(sr|senior)\b/i.test(title)) return 'Senior'
  const years = description.match(
    /(?:minimum (?:of )?|at least )(\d{1,2})\+? years? of (?:relevant |professional )?experience\b/i,
  )
  if (!years || /\bor (?:a )?(?:master|bachelor|phd|\d+\+? years?)/i.test(description)) return ''
  const n = Number(years[1])
  return n <= 1 ? 'New Grad / Entry' : n <= 3 ? 'Mid-level' : n <= 5 ? 'Upper Mid-level' : 'Senior'
}

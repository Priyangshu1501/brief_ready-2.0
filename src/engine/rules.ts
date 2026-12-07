import type { FieldKey, Priority, VagueCategory } from './types'

// ---------------------------------------------------------------------------
// Config - the easy things to tweak
// ---------------------------------------------------------------------------

export const FIELD_ORDER: FieldKey[] = [
  'deliverable',
  'features',
  'deadline',
  'budget',
  'audience',
  'platform',
  'style',
]

export const FIELD_LABELS: Record<FieldKey, string> = {
  deliverable: 'Deliverable',
  features: 'Pages & features',
  deadline: 'Deadline',
  budget: 'Budget',
  audience: 'Target audience',
  platform: 'Platform / tools',
  style: 'Style & branding',
}

/** How urgent it is to ask about a field. (unclear + low is bumped to medium in the analyser.) */
export const PRIORITY: Record<FieldKey, Priority> = {
  deliverable: 'high',
  deadline: 'high',
  features: 'high',
  budget: 'high',
  audience: 'medium',
  platform: 'medium',
  style: 'low',
}

/** Which field a kind of vague wording makes "unclear". null = general vagueness. */
export const CATEGORY_FIELD: Record<VagueCategory, FieldKey | null> = {
  style: 'style',
  quality: 'style',
  time: 'deadline',
  budget: 'budget',
  audience: 'audience',
  scope: 'features',
  deliverable: 'deliverable',
  general: null,
}

export const VAGUE_REASON: Record<VagueCategory, string> = {
  style: 'Subjective style word - it means different things to different people.',
  quality: 'Subjective quality claim - there is no measurable standard.',
  time: 'No concrete date or duration was given.',
  budget: 'No amount or range was given.',
  audience: 'The audience is not specific enough to design for.',
  scope: 'Open-ended scope - no concrete list was given.',
  deliverable: 'The deliverable is not named.',
  general: 'The decision is left open.',
}

export interface FactRule {
  field: FieldKey
  pattern: RegExp
}

export interface VagueRule {
  category: VagueCategory
  pattern: RegExp
  reason?: string
}

// ---------------------------------------------------------------------------
// Helpers (every pattern uses the g flag because the analyser uses matchAll)
// ---------------------------------------------------------------------------

const alt = (parts: string[]): string => [...parts].sort((a, b) => b.length - a.length).join('|')
const word = (parts: string[], flags = 'gi'): RegExp =>
  new RegExp(String.raw`\b(?:${alt(parts)})\b`, flags)
const re = (source: string, flags = 'gi'): RegExp => new RegExp(source, flags)

const NUMWORD = String.raw`(?:\d+(?:\s?(?:-|–|to)\s?\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty)`
const UNIT = String.raw`(?:(?:business|working)\s)?(?:hours?|days?|weeks?|months?)`
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`
const WEEKDAY = String.raw`(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)`
const BY = String.raw`(?:by|before|until|till|on|due(?:\son)?)`

const SYMBOL = String.raw`[$€£₹৳]`
const CODE = String.raw`\b(?:USD|BDT|INR|EUR|GBP|Tk\.?|Taka|Rs\.?)`
const CUR = String.raw`(?:${SYMBOL}|${CODE})`
const AMOUNT = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s?(?:k|m|lakhs?|lacs?|thousand|hundred)\b)?`
const RANGE_SEP = String.raw`\s?(?:-|–|—|to)\s?`
const QUALIFIER = String.raw`(?:\b(?:under|below|up to|upto|maximum of|maximum|max|around|about|approximately|approx|roughly|within|less than|not more than|at most)\s+)?`
const MONEY_PREFIX = String.raw`${CUR}\s?${AMOUNT}(?:${RANGE_SEP}(?:${CUR}\s?)?${AMOUNT})?`
const MONEY_SUFFIX = String.raw`${AMOUNT}(?:${RANGE_SEP}${AMOUNT})?\s?(?:USD|BDT|INR|EUR|GBP|dollars?|bucks|taka|tk|rupees?|euros?|pounds?)\b`

// ---------------------------------------------------------------------------
// FACT rules - things the client actually stated
// ---------------------------------------------------------------------------

const DELIVERABLES = [
  'landing pages?', 'web ?apps?', 'web applications?', 'mobile apps?',
  'e-?commerce (?:web ?site|site|store|shop|platform)', 'e-?commerce',
  'online (?:store|shop)', 'portfolio(?: web ?site)?', 'web ?sites?', 'web ?pages?',
  'apps?', 'applications?', 'logos?', 'brand identity', 'branding', 'posters?', 'flyers?',
  'brochures?', 'business cards?', 'videos?', 'animations?',
  'social media (?:posts?|graphics|content|ads?)', 'blog posts?', 'dashboards?',
  'chatbots?', 'newsletters?', 'presentations?', 'pitch decks?', 'ui design', 'ux design',
  'mockups?', 'wireframes?', 'e-?books?', 'prototypes?', 'mvp', 'software',
]

const FEATURES = [
  'log ?in', 'sign[- ]?up', 'sign[- ]?in', 'registration', 'user accounts?', 'user profiles?',
  'payments?', 'payment gateway', 'checkout', 'shopping cart', 'cart', 'booking',
  'appointments?', 'reservations?', 'contact form', 'admin (?:panel|dashboard)',
  'search (?:bar|function(?:ality)?|feature)', 'gallery', 'newsletter (?:sign[- ]?up|subscription)',
  'multi-?language', 'multilingual', 'responsive(?: design)?', 'mobile[- ]friendly', 'seo',
  'analytics', 'notifications?', 'comments?', 'reviews?', 'ratings?', 'live chat',
  'product catalog(?:ue)?', 'inventory', 'blog', 'faq', 'testimonials?',
  'pricing (?:page|table)', 'about (?:us )?page', 'contact page', 'home ?page',
  'services? page', 'cms', 'api', 'integrations?',
]

const AUDIENCE_TERMS = [
  'students?', 'teachers?', 'parents?', 'kids', 'children', 'teen(?:s|agers?)', 'seniors?',
  'elderly', 'women', 'men', 'millennials', 'gen ?z', 'professionals?', 'freelancers?',
  'entrepreneurs?', 'start-?ups?', 'business(?:es)?', 'business owners?', 'customers?',
  'clients?', 'patients?', 'doctors?', 'farmers?', 'tourists?', 'travell?ers?', 'gamers?',
  'developers?', 'designers?', 'job ?seekers?', 'shoppers?', 'members', 'employees',
  'young adults', 'beginners', 'investors', 'families', 'pet owners', 'homeowners',
  'buyers', 'sellers', 'artists', 'musicians', 'athletes', 'fans', 'readers', 'learners',
]
const AUDIENCE_MODIFIERS = String.raw`(?:(?:our|my|the|their|local|young|new|existing|potential|first-time|college|university|high-school|small|medium|large|busy|working|international)\s+){0,3}`

const PLATFORMS = [
  'word ?press', 'shopify', 'wix', 'squarespace', 'webflow', 'woo ?commerce', 'magento',
  'next\\.?js', 'nuxt', 'vue(?:\\.js)?', 'angular', 'laravel', 'django', 'flask', 'node\\.js',
  'flutter', 'react native', 'figma', 'canva', 'adobe xd', 'photoshop', 'illustrator',
  'android', 'ios', 'iphone', 'ipad', 'google play', 'app store', 'facebook', 'instagram',
  'tiktok', 'youtube', 'linkedin', 'twitter', 'whatsapp', 'telegram', 'pinterest',
  'snapchat', 'github pages', 'firebase', 'supabase', 'aws', 'vercel', 'netlify',
  'html(?:/css)?', 'php', 'python', 'java(?:script)?', 'typescript',
]

const COLOR = String.raw`(?:black|white|blue|navy|red|green|yellow|orange|purple|violet|pink|gr[ae]y|brown|teal|maroon|gold(?:en)?|silver|beige|cyan)`

export const FACT_RULES: FactRule[] = [
  { field: 'deliverable', pattern: word(DELIVERABLES) },

  { field: 'features', pattern: word(FEATURES) },
  {
    field: 'features',
    pattern: re(String.raw`\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b`),
  },

  // --- deadlines: relative durations, weekdays, calendar dates, quarters ---
  {
    field: 'deadline',
    pattern: re(
      String.raw`\b(?:within|in|after|over|inside)\s+(?:the\s+next\s+)?${NUMWORD}\s?-?\s?${UNIT}\b`,
    ),
  },
  {
    field: 'deadline',
    pattern: re(
      String.raw`\b${NUMWORD}\s?-?\s?${UNIT}\s+(?:timeline|turnaround|deadline|delivery|time\s?frame|window)\b`,
    ),
  },
  {
    field: 'deadline',
    pattern: re(
      String.raw`\b(?:${BY}\s+(?:this\s+|next\s+|coming\s+)?|this\s+|next\s+|coming\s+)${WEEKDAY}\b`,
    ),
  },
  {
    field: 'deadline',
    pattern: re(
      String.raw`\b(?:${BY}\s+)?(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?${MONTH}\b(?:,?\s+\d{4})?`,
    ),
  },
  {
    field: 'deadline',
    pattern: re(String.raw`\b(?:${BY}\s+)?${MONTH}\s+\d{1,2}(?:st|nd|rd|th)?\b(?:,?\s+\d{4})?`),
  },
  {
    field: 'deadline',
    pattern: re(String.raw`\b(?:(?:by|before|until|till|end of|early|mid|late)\s+)?${MONTH}\s+\d{4}\b`),
  },
  {
    field: 'deadline',
    pattern: re(
      String.raw`\b(?:by|before)\s+(?:the\s+)?(?:end|middle|start|beginning)\s+of\s+(?:the\s+)?${MONTH}\b`,
    ),
  },
  { field: 'deadline', pattern: re(String.raw`\b(?:by|before|until|till)\s+${MONTH}\b`) },
  {
    field: 'deadline',
    pattern: re(String.raw`\b(?:${BY}\s+)?(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\b`),
  },
  {
    field: 'deadline',
    pattern: re(
      String.raw`\b(?:(?:by|before|until)\s+)?(?:tomorrow|tonight|today|next week|next month|this week|this month|this weekend|end of (?:the )?(?:day|week|month|year|quarter)|eod|eow)\b`,
    ),
  },
  { field: 'deadline', pattern: re(String.raw`\b(?:(?:by|before|end of)\s+)?Q[1-4]\b(?:\s+\d{4})?`) },

  // --- budgets: symbols, currency codes, ranges, "budget of 5k" ---
  { field: 'budget', pattern: re(String.raw`${QUALIFIER}${MONEY_PREFIX}`) },
  { field: 'budget', pattern: re(String.raw`${QUALIFIER}${MONEY_SUFFIX}`) },
  {
    field: 'budget',
    pattern: re(
      String.raw`\bbudget\s*(?:is|of|:|=|around|about|up to|max(?:imum)?|under)?\s*(?:${MONEY_PREFIX}|${MONEY_SUFFIX}|${AMOUNT})`,
    ),
  },
  {
    field: 'budget',
    pattern: re(String.raw`\b\d+(?:\.\d+)?\s?(?:k|m|lakhs?|thousand)\s+budget\b`),
  },

  // --- audience: explicit statements only ---
  {
    field: 'audience',
    pattern: re(
      String.raw`\b(?:for|targeting|aimed at|designed for|built for|geared (?:to|towards?)|serving|catering to)\s+${AUDIENCE_MODIFIERS}(?:${alt(AUDIENCE_TERMS)})\b`,
    ),
  },
  {
    field: 'audience',
    pattern: re(
      String.raw`\btarget(?:ed)?\s+(?:audience|market|customers|users|group)(?:\s+(?:is|are)|\s?[:=])?\s+[^.,;\n!?।]+`,
    ),
  },
  {
    field: 'audience',
    pattern: re(String.raw`\b(?:my|our)\s+(?:audience|customers|clients|users)\s+(?:is|are)\s+[^.,;\n!?।]+`),
  },

  // --- platform / tools ---
  { field: 'platform', pattern: word(PLATFORMS) },
  { field: 'platform', pattern: re(String.raw`\bReact(?:\.js| Native)?\b`, 'g') },

  // --- style: only concrete direction counts (colours, hex codes, modes, reference links) ---
  { field: 'style', pattern: re(String.raw`\b${COLOR}\b(?:\s*(?:,|and|&|/)\s*${COLOR}\b)*`) },
  { field: 'style', pattern: re(String.raw`#(?:[0-9a-f]{6}|[0-9a-f]{3})\b`) },
  { field: 'style', pattern: re(String.raw`\b(?:dark|light)\s+(?:mode|theme)\b`) },
  { field: 'style', pattern: re(String.raw`https?:\/\/[^\s<>()]*[^\s<>().,;:!?]`) },
]

// ---------------------------------------------------------------------------
// VAGUE rules - wording that sounds like a decision but is not one
// ---------------------------------------------------------------------------

const EVENTS = [
  'eid(?:-ul-(?:fitr|adha))?', 'christmas', 'new year', 'ramadan', 'diwali', 'durga puja',
  'puja', 'pohela boishakh', 'launch', 'event', 'meeting', 'conference', 'exam', 'semester',
]

export const VAGUE_RULES: VagueRule[] = [
  // style
  {
    category: 'style',
    pattern: word([
      'modern', 'clean', 'sleek', 'simple', 'minimal(?:ist|istic)?', 'nice(?:-looking)?',
      'beautiful', 'attractive', 'good[- ]looking', 'professional(?:-looking)?', 'elegant',
      'stylish', 'trendy', 'fancy', 'cool', 'creative', 'unique', 'eye[- ]catching', 'catchy',
      'premium', 'luxur(?:y|ious)', 'fresh', 'user[- ]friendly', 'easy to use', 'intuitive',
      'looks? (?:good|great|nice|amazing)', 'stand out', 'wow', 'polished', 'cutting[- ]edge',
      'state[- ]of[- ]the[- ]art', 'innovative', 'futuristic',
    ]),
  },
  // quality
  {
    category: 'quality',
    pattern: word([
      'high[- ]quality', 'best', 'great', 'awesome', 'amazing', 'excellent', 'top[- ]notch',
      'world[- ]class', 'better', 'perfect', 'good', 'decent', 'fantastic', 'fast[- ]loading',
    ]),
  },
  // time
  {
    category: 'time',
    pattern: word([
      'asap', 'as soon as possible', 'urgent(?:ly)?', 'soon', 'quick(?:ly)?', 'fast',
      'immediately', 'right away', 'in a hurry', 'shortly', 'quick turnaround', 'rush(?:ed)?',
      'no rush', 'last[- ]minute', 'whenever', 'at the earliest', 'some time', 'later',
      'eventually', '(?:in )?a (?:few|couple of) (?:hours|days|weeks|months)',
      '(?:in )?(?:few|couple of) (?:days|weeks)',
    ]),
  },
  {
    category: 'time',
    reason: 'Tied to an event, not a date - the exact date still needs confirming.',
    pattern: re(String.raw`\b(?:by|before|ahead of|in time for)\s+(?:the\s+)?(?:${alt(EVENTS)})\b`),
  },
  // budget
  {
    category: 'budget',
    pattern: word([
      'cheap(?:ly|er|est)?', 'affordable', 'low[- ]?(?:cost|budget|price)', 'inexpensive',
      'reasonable(?: price| cost| rate)?', 'tight budget', 'small budget', 'limited budget',
      'flexible(?: budget)?', 'budget[- ]friendly', 'not too (?:expensive|costly)',
      'good price', 'competitive(?: price| rate)?', 'best price', 'as (?:low|cheap) as possible',
      'within (?:my )?budget', 'negotiable', 'economical', 'value for money',
    ]),
  },
  // audience
  {
    category: 'audience',
    pattern: word([
      'everyone', 'everybody', 'anyone', 'anybody', 'general (?:public|audience)',
      'wide audience', 'broad audience', 'all ages', 'all kinds of people', 'the public',
      'mass market',
    ]),
  },
  // scope
  {
    category: 'scope',
    pattern: word([
      'a few', 'some', 'several', 'many', 'lots of', 'a lot of', 'various', 'multiple',
      'and so on', 'and more', 'and other stuff', 'something like', 'similar to', 'just like',
      'same as', 'kind of like', 'everything', 'all (?:the )?(?:features|pages)',
      'full[- ]featured', 'basic', 'standard', 'as needed', 'whatever', 'anything',
    ]),
  },
  { category: 'scope', pattern: re(String.raw`\betc\b\.?`) },
  // deliverable
  { category: 'deliverable', pattern: word(['something', 'stuff', 'a thing']) },
  // general
  {
    category: 'general',
    pattern: word([
      'not (?:sure|decided|fixed|final|clear)', 'tbd', 'to be decided', 'undecided',
      "haven['’]t decided", 'decide later', 'you (?:decide|choose)', 'up to you', 'your choice',
      'surprise me', "i['’]ll (?:tell|let) you later", 'figure (?:it )?out later',
    ]),
  },
]

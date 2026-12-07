import { segmentText } from './segmenter.ts'
import {
  CATEGORY_FIELD,
  FACT_RULES,
  FIELD_LABELS,
  FIELD_ORDER,
  PRIORITY,
  VAGUE_REASON,
  VAGUE_RULES,
} from './rules.ts'
import type {
  AnalysisResult,
  ChecklistItem,
  ClarityMeter,
  Evidence,
  Fact,
  FieldKey,
  FieldResult,
  Highlight,
  Priority,
  Segment,
  Status,
  TextPart,
  UnclearItem,
  VagueCategory,
} from './types.ts'

export type * from './types.ts'
export { segmentText } from './segmenter.ts'

// ---------------------------------------------------------------------------
// 1. Data extraction + vague word detection -> candidate spans
// ---------------------------------------------------------------------------

interface Candidate {
  start: number
  end: number
  kind: 'fact' | 'vague'
  field: FieldKey | null
  category?: VagueCategory
  reason?: string
}

function trimSpan(input: string, start: number, end: number): { start: number; end: number } | null {
  let s = start
  let e = end
  while (s < e && /\s/.test(input[s])) s++
  while (e > s && /[\s,;:]/.test(input[e - 1])) e--
  return e > s ? { start: s, end: e } : null
}

function collectCandidates(input: string): Candidate[] {
  const out: Candidate[] = []

  for (const rule of FACT_RULES) {
    for (const m of input.matchAll(rule.pattern)) {
      const span = trimSpan(input, m.index, m.index + m[0].length)
      if (span) out.push({ ...span, kind: 'fact', field: rule.field })
    }
  }

  for (const rule of VAGUE_RULES) {
    for (const m of input.matchAll(rule.pattern)) {
      const span = trimSpan(input, m.index, m.index + m[0].length)
      if (span) {
        out.push({
          ...span,
          kind: 'vague',
          field: CATEGORY_FIELD[rule.category],
          category: rule.category,
          reason: rule.reason ?? VAGUE_REASON[rule.category],
        })
      }
    }
  }
  return out
}

/** Longest match wins; on a tie a concrete fact beats vague wording. Result never overlaps. */
function resolveOverlaps(cands: Candidate[]): Candidate[] {
  const sorted = [...cands].sort(
    (a, b) =>
      b.end - b.start - (a.end - a.start) ||
      (a.kind === b.kind ? 0 : a.kind === 'fact' ? -1 : 1) ||
      a.start - b.start,
  )
  const accepted: Candidate[] = []
  for (const c of sorted) {
    if (!accepted.some((a) => c.start < a.end && a.start < c.end)) accepted.push(c)
  }
  return accepted.sort((a, b) => a.start - b.start)
}

function segmentIdAt(segments: Segment[], pos: number): number {
  const inside = segments.find((s) => pos >= s.start && pos < s.end)
  if (inside) return inside.id
  let last = 0
  for (const s of segments) if (s.start <= pos) last = s.id
  return last
}

function makeEvidence(input: string, segments: Segment[], c: Candidate): Evidence {
  return {
    quote: input.slice(c.start, c.end),
    start: c.start,
    end: c.end,
    segmentId: segmentIdAt(segments, c.start),
  }
}

// ---------------------------------------------------------------------------
// 2. Status assignment
// ---------------------------------------------------------------------------

/** confirmed = client stated a concrete value; unclear = only vague wording; missing = nothing. */
export function assignStatus(factCount: number, vagueCount: number): Status {
  if (factCount > 0) return 'confirmed'
  if (vagueCount > 0) return 'unclear'
  return 'missing'
}

function uniqueCaseInsensitive(values: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const v of values) {
    const key = v.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      out.push(v)
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// 3. Decision checklist (missing decisions + prioritised questions)
// ---------------------------------------------------------------------------

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

function formatTerms(terms: string[]): string {
  const quoted = uniqueCaseInsensitive(terms).map((t) => `"${t}"`)
  if (quoted.length <= 1) return quoted[0] ?? ''
  if (quoted.length === 2) return `${quoted[0]} and ${quoted[1]}`
  return `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1]}`
}

function questionFor(
  field: FieldKey,
  status: 'unclear' | 'missing',
  terms: string[],
  deliverable: string,
): { question: string; why: string } {
  const quoted = formatTerms(terms)
  const isApp = /\bapps?\b|application/i.test(deliverable)
  const target = deliverable ? `the ${deliverable}` : 'the project'
  const parts = isApp ? 'screens' : 'pages'

  switch (field) {
    case 'deliverable':
      return {
        question:
          status === 'unclear'
            ? `You wrote ${quoted}. What exactly should be delivered?`
            : 'What exactly do you need delivered (for example a website, an app or a logo)?',
        why: 'The request does not name a specific deliverable, so the scope cannot be sized.',
      }
    case 'deadline':
      return {
        question:
          status === 'unclear'
            ? `You wrote ${quoted}. What exact date do you need this by?`
            : 'When do you need this delivered? Please give a date, and any milestones.',
        why:
          status === 'unclear'
            ? 'Time words mean different things to different people, so a real date is needed to plan the work.'
            : 'No deadline was stated, and the timeline and price both depend on it.',
      }
    case 'budget':
      return {
        question:
          status === 'unclear'
            ? `You wrote ${quoted}. What amount or range do you have in mind?`
            : 'What budget (or budget range) do you have for this project?',
        why:
          status === 'unclear'
            ? 'A price word is not a number, so it cannot be used to quote or scope the work.'
            : 'No amount was stated, and budget decides what scope is realistic.',
      }
    case 'features':
      return {
        question:
          status === 'unclear'
            ? `You wrote ${quoted}. Can you list the exact ${parts} and features you need?`
            : `Which ${parts} and features should ${target} include?`,
        why: 'No concrete list of pages or features was given, so scope cannot be fixed without guessing.',
      }
    case 'audience':
      return {
        question:
          status === 'unclear'
            ? `You wrote ${quoted}. Which specific group should this be built for first?`
            : 'Who is the target audience (for example customers, students or small businesses)?',
        why: 'The audience shapes the content, tone and design, and no specific group was stated.',
      }
    case 'platform':
      return {
        question:
          'Is there a platform or tool this must use or be published on (for example WordPress, Shopify or Instagram)?',
        why: 'Platform choice changes cost, hosting and the skills required, and none was stated.',
      }
    case 'style':
      return {
        question:
          status === 'unclear'
            ? `What does ${quoted} look like to you? Please share 2 or 3 examples, brand colours or reference sites.`
            : 'Do you have a logo, brand colours or reference examples to follow?',
        why:
          status === 'unclear'
            ? 'Style words are subjective; concrete examples avoid redesign rounds.'
            : 'No visual direction was given.',
      }
  }
}

function buildChecklist(fields: FieldResult[], deliverables: string[]): ChecklistItem[] {
  const deliverable = deliverables[0]?.toLowerCase() ?? ''
  const items: ChecklistItem[] = []

  for (const f of fields) {
    if (f.status === 'confirmed') continue
    const base = PRIORITY[f.key]
    // Vague wording the client DID write deserves a question sooner than a silent gap.
    const priority: Priority = f.status === 'unclear' && base === 'low' ? 'medium' : base
    const { question, why } = questionFor(f.key, f.status, f.unclear.map((u) => u.term), deliverable)
    items.push({
      id: `q-${f.key}`,
      field: f.key,
      label: f.label,
      status: f.status,
      priority,
      question,
      why,
    })
  }

  return items.sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      FIELD_ORDER.indexOf(a.field) - FIELD_ORDER.indexOf(b.field),
  )
}

// ---------------------------------------------------------------------------
// 4. Clarity meter
// ---------------------------------------------------------------------------

export function buildMeter(fields: FieldResult[]): ClarityMeter {
  const total = fields.length
  const confirmed = fields.filter((f) => f.status === 'confirmed').length
  const unclear = fields.filter((f) => f.status === 'unclear').length
  const missing = total - confirmed - unclear
  const confirmedPct = total ? Math.round((confirmed / total) * 100) : 0
  const unclearPct = total ? Math.round((unclear / total) * 100) : 0
  const missingPct = total ? 100 - confirmedPct - unclearPct : 0
  return { total, confirmed, unclear, missing, confirmedPct, unclearPct, missingPct }
}

// ---------------------------------------------------------------------------
// 5. Main entry point
// ---------------------------------------------------------------------------

export function analyseRequest(input: string): AnalysisResult {
  const segments = segmentText(input)
  const accepted = input.trim() ? resolveOverlaps(collectCandidates(input)) : []

  const facts: Fact[] = []
  const unclearItems: UnclearItem[] = []
  const highlights: Highlight[] = []

  for (const c of accepted) {
    const evidence = makeEvidence(input, segments, c)
    if (c.kind === 'fact' && c.field) {
      facts.push({ field: c.field, label: FIELD_LABELS[c.field], value: evidence.quote, evidence })
      highlights.push({ start: c.start, end: c.end, text: evidence.quote, kind: 'confirmed', field: c.field })
    } else if (c.category) {
      unclearItems.push({
        field: c.field,
        category: c.category,
        term: evidence.quote,
        reason: c.reason ?? VAGUE_REASON[c.category],
        evidence,
      })
      highlights.push({ start: c.start, end: c.end, text: evidence.quote, kind: 'unclear', field: c.field })
    }
  }

  const fields: FieldResult[] = FIELD_ORDER.map((key) => {
    const fFacts = facts.filter((f) => f.field === key)
    const fUnclear = unclearItems.filter((u) => u.field === key)
    return {
      key,
      label: FIELD_LABELS[key],
      status: assignStatus(fFacts.length, fUnclear.length),
      value: fFacts.length ? uniqueCaseInsensitive(fFacts.map((f) => f.value)).join(', ') : null,
      facts: fFacts,
      unclear: fUnclear,
    }
  })

  const deliverables = uniqueCaseInsensitive(
    facts.filter((f) => f.field === 'deliverable').map((f) => f.value.toLowerCase()),
  )

  return {
    input,
    isEmpty: input.trim() === '',
    segments,
    fields,
    facts,
    unclearItems,
    checklist: buildChecklist(fields, deliverables),
    deliverables,
    highlights,
    meter: buildMeter(fields),
  }
}

// ---------------------------------------------------------------------------
// 6. Helper for the Evidence View
// ---------------------------------------------------------------------------

/** Cuts the ORIGINAL text into parts so the UI can wrap highlighted parts in <mark>. */
export function splitByHighlights(input: string, highlights: Highlight[]): TextPart[] {
  const parts: TextPart[] = []
  let cursor = 0
  for (const h of highlights) {
    if (h.start > cursor) parts.push({ text: input.slice(cursor, h.start), kind: null, field: null })
    parts.push({ text: input.slice(h.start, h.end), kind: h.kind, field: h.field })
    cursor = h.end
  }
  if (cursor < input.length) parts.push({ text: input.slice(cursor), kind: null, field: null })
  return parts
}

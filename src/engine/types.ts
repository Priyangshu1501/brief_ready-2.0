// Shared types for the BriefReady analysis engine.
// Rule: the engine only ever reports text that the client actually wrote.

export type FieldKey =
  | 'deliverable'
  | 'features'
  | 'deadline'
  | 'budget'
  | 'audience'
  | 'platform'
  | 'style'

export type Status = 'confirmed' | 'unclear' | 'missing'
export type Priority = 'high' | 'medium' | 'low'

export type VagueCategory =
  | 'style'
  | 'quality'
  | 'time'
  | 'budget'
  | 'audience'
  | 'scope'
  | 'deliverable'
  | 'general'

/** One sentence / line of the client message. start/end index into the ORIGINAL input. */
export interface Segment {
  id: number
  text: string
  start: number
  end: number
}

/** Exact words from the client message that back up a finding. */
export interface Evidence {
  quote: string
  start: number
  end: number
  segmentId: number
}

/** A concrete fact the client stated (e.g. "by Friday", "$500"). */
export interface Fact {
  field: FieldKey
  label: string
  value: string // always identical to evidence.quote - never rewritten
  evidence: Evidence
}

/** Vague wording the client used (e.g. "modern", "quickly"). */
export interface UnclearItem {
  field: FieldKey | null // null = general vagueness, not tied to one field
  category: VagueCategory
  term: string
  reason: string
  evidence: Evidence
}

export interface FieldResult {
  key: FieldKey
  label: string
  status: Status
  value: string | null // null => show "To be confirmed"
  facts: Fact[]
  unclear: UnclearItem[]
}

export interface Highlight {
  start: number
  end: number
  text: string
  kind: 'confirmed' | 'unclear'
  field: FieldKey | null
}

export interface TextPart {
  text: string
  kind: 'confirmed' | 'unclear' | null
  field: FieldKey | null
}

export interface ChecklistItem {
  id: string
  field: FieldKey
  label: string
  status: 'unclear' | 'missing'
  priority: Priority
  question: string
  why: string
}

export interface ClarityMeter {
  total: number
  confirmed: number
  unclear: number
  missing: number
  confirmedPct: number
  unclearPct: number
  missingPct: number
}

export interface AnalysisResult {
  input: string
  isEmpty: boolean
  segments: Segment[]
  fields: FieldResult[] // always all fields, in FIELD_ORDER
  facts: Fact[] // "Confirmed Facts" card
  unclearItems: UnclearItem[] // "Unclear Wording" card
  checklist: ChecklistItem[] // "Missing Decisions" + prioritised questions, sorted
  deliverables: string[] // Deliverables checklist (confirmed only)
  highlights: Highlight[] // for the Evidence View, sorted, never overlapping
  meter: ClarityMeter
}

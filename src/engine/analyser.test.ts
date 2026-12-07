import { describe, expect, it } from 'vitest'
import { analyseRequest, assignStatus, segmentText, splitByHighlights } from './analyser'
import type { AnalysisResult, FieldKey } from './analyser'

const factValues = (r: AnalysisResult, field: FieldKey): string[] =>
  r.facts.filter((f) => f.field === field).map((f) => f.value)
const terms = (r: AnalysisResult): string[] => r.unclearItems.map((u) => u.term.toLowerCase())
const status = (r: AnalysisResult, field: FieldKey): string =>
  r.fields.find((f) => f.key === field)?.status ?? 'none'

const SAMPLES = [
  'Build a modern website quickly.',
  'I need a 5-page WordPress website for college students with login and contact form. Budget is $500-$800. First draft by Friday, final by 15 March 2027. Clean look, blue and white.',
  'Make something cool for everyone ASAP, cheap please. Before Eid. etc.',
  'Need a logo and 3 social media posts within 2 weeks, budget BDT 20,000.',
  '- Landing page\n- Contact form\n- Instagram posts\nTarget audience is young entrepreneurs in Dhaka.',
  'Redesign our app, something like Uber but better. Not sure about the budget yet.',
]

describe('segmentText', () => {
  it('splits sentences and keeps offsets into the original text', () => {
    const input = 'Build a site. It should be fast! Is it possible?'
    const segs = segmentText(input)
    expect(segs.map((s) => s.text)).toEqual(['Build a site.', 'It should be fast!', 'Is it possible?'])
    for (const s of segs) expect(input.slice(s.start, s.end)).toBe(s.text)
  })

  it('does not split decimals or domains', () => {
    expect(segmentText('Budget is $1.5k for example.com').length).toBe(1)
  })

  it('splits on new lines and strips bullet markers', () => {
    const segs = segmentText('- Home page\n- About page\n1. Contact page')
    expect(segs.map((s) => s.text)).toEqual(['Home page', 'About page', 'Contact page'])
  })

  it('handles the Bangla danda', () => {
    expect(segmentText('প্রথম বাক্য। দ্বিতীয় বাক্য।').length).toBe(2)
  })

  it('returns nothing for empty or whitespace input', () => {
    expect(segmentText('')).toEqual([])
    expect(segmentText('   \n  ')).toEqual([])
  })
})

describe('data extraction', () => {
  it('finds deliverables', () => {
    const r = analyseRequest('I need a landing page and a logo.')
    expect(factValues(r, 'deliverable')).toEqual(['landing page', 'logo'])
    expect(r.deliverables).toEqual(['landing page', 'logo'])
  })

  it('finds concrete deadlines in many forms', () => {
    expect(factValues(analyseRequest('Need it by Friday.'), 'deadline')).toEqual(['by Friday'])
    expect(factValues(analyseRequest('Ready within 2 weeks please'), 'deadline')).toEqual(['within 2 weeks'])
    expect(factValues(analyseRequest('Deadline: 15 March 2027'), 'deadline')).toEqual(['15 March 2027'])
    expect(factValues(analyseRequest('Launch by end of the month'), 'deadline')).toEqual(['by end of the month'])
    expect(factValues(analyseRequest('Due 12/05/2027'), 'deadline')).toEqual(['Due 12/05/2027'])
    expect(factValues(analyseRequest('Delivery in 2-3 weeks'), 'deadline')).toEqual(['in 2-3 weeks'])
  })

  it('finds several deadlines in one message', () => {
    const r = analyseRequest('First draft by Friday and final version by 20 April 2027.')
    expect(factValues(r, 'deadline')).toEqual(['by Friday', 'by 20 April 2027'])
  })

  it('finds budgets in many forms', () => {
    expect(factValues(analyseRequest('Budget is $500-$800'), 'budget')).toEqual(['Budget is $500-$800'])
    expect(factValues(analyseRequest('We can pay BDT 20,000'), 'budget')).toEqual(['BDT 20,000'])
    expect(factValues(analyseRequest('around 5k USD'), 'budget')).toEqual(['around 5k USD'])
    expect(factValues(analyseRequest('We have a 2k budget'), 'budget')).toEqual(['2k budget'])
    expect(factValues(analyseRequest('Can spend ৳15000'), 'budget')).toEqual(['৳15000'])
  })

  it('finds explicit target audiences only', () => {
    expect(factValues(analyseRequest('A site for college students'), 'audience')).toEqual(['for college students'])
    expect(factValues(analyseRequest('Target audience is young entrepreneurs in Dhaka.'), 'audience')).toEqual([
      'Target audience is young entrepreneurs in Dhaka',
    ])
    expect(status(analyseRequest('Build a website'), 'audience')).toBe('missing')
  })

  it('finds platforms and tools', () => {
    const r = analyseRequest('Use WordPress and post on Instagram, design in Figma.')
    expect(factValues(r, 'platform')).toEqual(['WordPress', 'Instagram', 'Figma'])
  })

  it('finds features and page counts', () => {
    const r = analyseRequest('A 5-page site with login, payment and a contact form.')
    expect(factValues(r, 'features')).toEqual(['5-page', 'login', 'payment', 'contact form'])
  })

  it('treats colours, hex codes and reference links as concrete style direction', () => {
    const r = analyseRequest('Use blue and white with #FF8800 accents, like https://example.com/home.')
    expect(factValues(r, 'style')).toEqual(['blue and white', '#FF8800', 'https://example.com/home'])
  })
})

describe('vague word detection', () => {
  it('flags the classic vague words', () => {
    const r = analyseRequest('Build a modern website quickly.')
    expect(terms(r)).toEqual(['modern', 'quickly'])
  })

  it('flags vague budgets, audiences, scope and general indecision', () => {
    const r = analyseRequest('Cheap site for everyone with some pages, etc. Not sure about the rest.')
    const t = terms(r)
    expect(t).toContain('cheap')
    expect(t).toContain('everyone')
    expect(t).toContain('some')
    expect(t).toContain('etc.')
    expect(t).toContain('not sure')
  })

  it('does not treat vague durations as deadlines', () => {
    const r = analyseRequest('I need it in a few days.')
    expect(status(r, 'deadline')).toBe('unclear')
    expect(factValues(r, 'deadline')).toEqual([])
  })

  it('treats event-based deadlines as unclear, not confirmed', () => {
    const r = analyseRequest('Please finish before Eid.')
    expect(status(r, 'deadline')).toBe('unclear')
  })

  it('is case-insensitive', () => {
    expect(terms(analyseRequest('MODERN and ASAP'))).toEqual(['modern', 'asap'])
  })
})

describe('status assignment', () => {
  it('assignStatus follows confirmed > unclear > missing', () => {
    expect(assignStatus(1, 3)).toBe('confirmed')
    expect(assignStatus(0, 2)).toBe('unclear')
    expect(assignStatus(0, 0)).toBe('missing')
  })

  it('classifies the demo sentence correctly', () => {
    const r = analyseRequest('Build a modern website quickly.')
    expect(status(r, 'deliverable')).toBe('confirmed')
    expect(status(r, 'deadline')).toBe('unclear')
    expect(status(r, 'style')).toBe('unclear')
    expect(status(r, 'budget')).toBe('missing')
    expect(status(r, 'features')).toBe('missing')
    expect(status(r, 'audience')).toBe('missing')
    expect(status(r, 'platform')).toBe('missing')
  })

  it('keeps a field confirmed when a concrete value is stated next to vague wording', () => {
    const r = analyseRequest('Need it by Friday, as soon as possible.')
    expect(status(r, 'deadline')).toBe('confirmed')
    expect(terms(r)).toContain('as soon as possible')
  })

  it('clarity meter adds up to 100%', () => {
    for (const s of SAMPLES) {
      const m = analyseRequest(s).meter
      expect(m.confirmed + m.unclear + m.missing).toBe(m.total)
      expect(m.confirmedPct + m.unclearPct + m.missingPct).toBe(100)
    }
  })

  it('demo sentence meter is 1 confirmed / 2 unclear / 4 missing', () => {
    const m = analyseRequest('Build a modern website quickly.').meter
    expect([m.confirmed, m.unclear, m.missing]).toEqual([1, 2, 4])
  })
})

describe('never-invent rule', () => {
  it('every fact is an exact quote from the client message', () => {
    for (const s of SAMPLES) {
      const r = analyseRequest(s)
      for (const f of r.facts) {
        expect(s.slice(f.evidence.start, f.evidence.end)).toBe(f.evidence.quote)
        expect(f.value).toBe(f.evidence.quote)
      }
      for (const u of r.unclearItems) {
        expect(s.slice(u.evidence.start, u.evidence.end)).toBe(u.evidence.quote)
      }
    }
  })

  it('missing fields never carry a value', () => {
    const r = analyseRequest('Build a modern website quickly.')
    for (const f of r.fields.filter((x) => x.status === 'missing')) {
      expect(f.value).toBeNull()
      expect(f.facts.length).toBe(0)
    }
  })

  it('does not invent a budget, deadline or audience from a vague request', () => {
    const r = analyseRequest('Build a modern website quickly.')
    expect(factValues(r, 'budget')).toEqual([])
    expect(factValues(r, 'deadline')).toEqual([])
    expect(factValues(r, 'audience')).toEqual([])
    expect(factValues(r, 'features')).toEqual([])
  })

  it('does not read numbers that are not money as a budget', () => {
    const r = analyseRequest('We have 500 users and need 3 pages in 2 weeks.')
    expect(factValues(r, 'budget')).toEqual([])
  })
})

describe('decision checklist', () => {
  it('has no entry for confirmed fields', () => {
    const r = analyseRequest('Build a modern website quickly.')
    const ids = r.checklist.map((c) => c.field)
    expect(ids).not.toContain('deliverable')
    expect(ids).toContain('deadline')
    expect(ids).toContain('budget')
  })

  it('is sorted high to low and ids are unique', () => {
    const r = analyseRequest('Build a modern website quickly.')
    const rank = { high: 0, medium: 1, low: 2 }
    const ranks = r.checklist.map((c) => rank[c.priority])
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
    expect(new Set(r.checklist.map((c) => c.id)).size).toBe(r.checklist.length)
  })

  it('asks about deadline and features before style', () => {
    const order = analyseRequest('Build a modern website quickly.').checklist.map((c) => c.field)
    expect(order.indexOf('deadline')).toBeLessThan(order.indexOf('style'))
    expect(order.indexOf('features')).toBeLessThan(order.indexOf('style'))
  })

  it('quotes the vague wording and always explains why', () => {
    const r = analyseRequest('Build a modern website quickly.')
    const deadline = r.checklist.find((c) => c.field === 'deadline')
    expect(deadline?.question).toContain('"quickly"')
    expect(deadline?.status).toBe('unclear')
    for (const c of r.checklist) expect(c.why.length).toBeGreaterThan(0)
  })

  it('bumps vague style wording from low to medium priority', () => {
    const vague = analyseRequest('A modern website').checklist.find((c) => c.field === 'style')
    const none = analyseRequest('A website').checklist.find((c) => c.field === 'style')
    expect(vague?.priority).toBe('medium')
    expect(none?.priority).toBe('low')
  })

  it('has nothing left to ask when everything is confirmed', () => {
    const r = analyseRequest(
      'A 5-page WordPress website for college students. Budget is $500. Due by Friday. Use blue and white.',
    )
    expect(r.checklist).toEqual([])
  })
})

describe('evidence highlights', () => {
  it('are sorted, never overlap, and reconstruct the original text exactly', () => {
    for (const s of SAMPLES) {
      const r = analyseRequest(s)
      for (let i = 1; i < r.highlights.length; i++) {
        expect(r.highlights[i].start).toBeGreaterThanOrEqual(r.highlights[i - 1].end)
      }
      expect(splitByHighlights(s, r.highlights).map((p) => p.text).join('')).toBe(s)
    }
  })

  it('marks facts as confirmed and vague wording as unclear', () => {
    const r = analyseRequest('Build a modern website quickly.')
    const kinds = Object.fromEntries(r.highlights.map((h) => [h.text, h.kind]))
    expect(kinds).toEqual({ modern: 'unclear', website: 'confirmed', quickly: 'unclear' })
  })

  it('prefers the longer match when two rules overlap', () => {
    const r = analyseRequest('We need an e-commerce website.')
    expect(factValues(r, 'deliverable')).toEqual(['e-commerce website'])
  })

  it('links evidence back to the right segment', () => {
    const r = analyseRequest('Need a logo. Deadline is by Friday.')
    const deadline = r.facts.find((f) => f.field === 'deadline')
    expect(deadline?.evidence.segmentId).toBe(1)
  })
})

describe('edge cases', () => {
  it('handles empty and whitespace-only input', () => {
    for (const s of ['', '   ', '\n\n']) {
      const r = analyseRequest(s)
      expect(r.isEmpty).toBe(true)
      expect(r.highlights).toEqual([])
      expect(r.meter.missing).toBe(r.meter.total)
    }
  })

  it('handles text with no recognisable details', () => {
    const r = analyseRequest('Hello, can we talk tomorrow?')
    expect(r.meter.confirmed).toBe(1) // "tomorrow" is a stated time, so the deadline field is confirmed
  })

  it('is deterministic', () => {
    const s = SAMPLES[1]
    expect(analyseRequest(s)).toEqual(analyseRequest(s))
  })
})
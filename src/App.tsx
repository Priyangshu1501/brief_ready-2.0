import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  analyseRequest,
  type AnalysisResult,
  type ChecklistItem,
  type FieldResult,
  type Highlight,
  type Segment,
} from './engine/analyser'
import './App.css'

type ThemeId = 'aurora' | 'ocean' | 'sunset' | 'midnight' | 'paper'
type ToastKind = 'success' | 'warning' | 'error'

interface SampleRequest {
  id: string
  title: string
  category: 'vague' | 'partial' | 'clear'
  text: string
}

const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'bakery-vague',
    title: 'Vague Bakery Site',
    category: 'vague',
    text: 'Hi, we need a modern and clean website for our bakery quickly. Make it simple and user-friendly.',
  },
  {
    id: 'cafe-partial',
    title: 'Cafe with Menu & Booking',
    category: 'partial',
    text: 'Build a 4-page website for our cafe with a home page, about us, menu, and table booking page. We need it by May 20 and will send you the menu.',
  },
  {
    id: 'ecommerce-store',
    title: 'Online Store + Razorpay',
    category: 'partial',
    text: 'We want an online store with Razorpay checkout and WhatsApp chat. Needs to look classy and run smoothly. Launch ASAP.',
  },
  {
    id: 'portfolio-minimal',
    title: 'Minimal Portfolio',
    category: 'vague',
    text: 'Create a minimal, professional portfolio site with an Instagram gallery and a contact form.',
  },
  {
    id: 'blog-seo',
    title: 'SEO Blog Package',
    category: 'clear',
    text: 'We need 10 SEO blog posts delivered in 2 weeks. We will provide the keywords and share our brand name guidelines.',
  },
  {
    id: 'mobile-app',
    title: 'Mobile App MVP',
    category: 'partial',
    text: 'Build a simple mobile app with login and payment integration. We need it in 6 weeks.',
  },
  {
    id: 'logo-redesign',
    title: 'Logo Redesign',
    category: 'vague',
    text: 'Need a nice, modern logo for our startup quickly.',
  },
  {
    id: 'clinic-booking',
    title: 'Clinic Appointment Site',
    category: 'clear',
    text: 'Build a 5-page website for our dental clinic with a booking page and email confirmation by June 15. We will provide all text and photos.',
  },
  {
    id: 'super-short',
    title: 'Ultra-Short Message',
    category: 'vague',
    text: 'Need a website asap.',
  },
  {
    id: 'agency-landing',
    title: 'Agency Landing Page',
    category: 'partial',
    text: 'Design a clean, modern landing page with a contact form. Needs to be ready in 10 days.',
  },
]

interface ThemeOption {
  id: ThemeId
  name: string
  caption: string
  swatches: string[]
}

const THEMES: ThemeOption[] = [
  { id: 'aurora', name: 'Aurora', caption: 'Violet glow', swatches: ['#a78bfa', '#67e8f9', '#15162d'] },
  { id: 'ocean', name: 'Ocean', caption: 'Blue current', swatches: ['#60a5fa', '#2dd4bf', '#0d1b2b'] },
  { id: 'sunset', name: 'Sunset', caption: 'Warm coral', swatches: ['#fb7185', '#fdba74', '#27151e'] },
  { id: 'midnight', name: 'Midnight', caption: 'Quiet contrast', swatches: ['#5eead4', '#a3e635', '#101719'] },
  { id: 'paper', name: 'Paper', caption: 'Soft daylight', swatches: ['#6756e8', '#0891b2', '#f5f4f0'] },
]

function initialTheme(): ThemeId {
  try {
    const saved = localStorage.getItem('briefready-theme')
    if (THEMES.some((theme) => theme.id === saved)) return saved as ThemeId
  } catch {
    // The app still works when browser storage is disabled.
  }
  return 'aurora'
}

function statusText(status: FieldResult['status']): string {
  return status === 'confirmed' ? 'Confirmed' : status === 'unclear' ? 'Needs clarity' : 'Missing'
}

function buildBrief(result: AnalysisResult): string {
  const confirmed = result.facts.map((fact) => `- **${fact.label}:** ${fact.value}`)
  const unclear = result.unclearItems.map((item) => `- “${item.term}” — ${item.reason}`)
  const questions = result.checklist.map(
    (item, index) => `${index + 1}. **${item.priority.toUpperCase()} · ${item.label}:** ${item.question}`,
  )

  return [
    '# BriefReady — evidence-backed project brief',
    '',
    '## Confirmed details',
    ...(confirmed.length ? confirmed : ['- No concrete details were stated.']),
    '',
    '## Unclear wording',
    ...(unclear.length ? unclear : ['- None detected.']),
    '',
    '## Decisions to confirm',
    ...(questions.length ? questions : ['- No open decisions detected.']),
    '',
    '> Only details explicitly stated in the original request are treated as confirmed.',
  ].join('\n')
}

function renderSegment(segment: Segment, highlights: Highlight[]) {
  const inSegment = highlights.filter((item) => item.start < segment.end && item.end > segment.start)
  const parts: ReactNode[] = []
  let cursor = segment.start

  inSegment.forEach((item) => {
    const start = Math.max(segment.start, item.start)
    const end = Math.min(segment.end, item.end)
    if (start > cursor) {
      parts.push(
        <span key={`plain-${cursor}`}>
          {segment.text.slice(cursor - segment.start, start - segment.start)}
        </span>,
      )
    }
    parts.push(
      <mark
        className={`evidence-mark ${item.kind}`}
        key={`mark-${item.start}`}
        title={item.kind === 'confirmed' ? 'Concrete detail' : 'Vague wording'}
      >
        {segment.text.slice(start - segment.start, end - segment.start)}
      </mark>,
    )
    cursor = end
  })

  if (cursor < segment.end) {
    parts.push(<span key={`tail-${cursor}`}>{segment.text.slice(cursor - segment.start)}</span>)
  }
  return parts.length ? parts : segment.text
}

function PriorityPill({ item }: { item: ChecklistItem }) {
  return <span className={`priority-pill ${item.priority}`}>{item.priority} priority</span>
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(initialTheme)
  const [themeOpen, setThemeOpen] = useState(false)
  const [request, setRequest] = useState('')
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [checkedDeliverables, setCheckedDeliverables] = useState<string[]>([])
  const [checkedQuestions, setCheckedQuestions] = useState<string[]>([])
  const [toast, setToast] = useState<{ text: string; kind: ToastKind } | null>(null)
  const themePicker = useRef<HTMLDivElement>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('briefready-theme', theme)
    } catch {
      // Theme remains active for this session if storage is unavailable.
    }
  }, [theme])

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!themePicker.current?.contains(event.target as Node)) setThemeOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setThemeOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  function showToast(text: string, kind: ToastKind = 'success') {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ text, kind })
    toastTimer.current = window.setTimeout(() => setToast(null), 2800)
  }

  function runAnalysis(text = request) {
    if (!text.trim()) {
      showToast('Paste a client request or choose a sample to get started.', 'warning')
      return
    }
    if (text.length > 2000) {
      showToast('This request is over 2,000 characters. Shorten it before analysing.', 'error')
      return
    }

    const nextResult = analyseRequest(text)
    setResult(nextResult)
    setCheckedDeliverables([])
    setCheckedQuestions([])
    showToast('Analysis is ready. Every highlight links to the client’s exact words.')
    window.setTimeout(
      () => document.getElementById('analysis-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      80,
    )
  }

  function chooseSample(id: string, text: string) {
    setRequest(text)
    setActiveSampleId(id)
    runAnalysis(text)
  }

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(`${label} copied to clipboard.`)
    } catch {
      showToast('Clipboard access is unavailable in this browser.', 'error')
    }
  }

  function downloadBrief(format: 'md' | 'txt') {
    if (!result) return
    const markdown = buildBrief(result)
    const content = format === 'md' ? markdown : markdown.replace(/\*\*/g, '').replace(/^#+\s?/gm, '')
    const blob = new Blob([content], {
      type: format === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `BriefReady-Project-Brief.${format}`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast(`Project brief exported as .${format}.`)
  }

  function toggleChecked(value: string, current: string[], update: (items: string[]) => void) {
    update(current.includes(value) ? current.filter((item) => item !== value) : [...current, value])
  }

  const currentTheme = THEMES.find((item) => item.id === theme) ?? THEMES[0]

  return (
    <div className="app-shell" data-theme={theme}>
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />

      <div className="app-container">
        <header className="topbar">
          <a className="brand" href="#top" aria-label="BriefReady home">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path
                  d="M8 16.5 13.2 22 24 10"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="1.5" opacity=".55" />
              </svg>
            </span>
            <span className="brand-copy">
              <strong>BriefReady</strong>
              <small>CLARITY ENGINE</small>
            </span>
          </a>

          <div className="topbar-actions">
            {result && (
              <div className="export-actions">
                <button
                  className="button button-quiet compact"
                  onClick={() => void copyText('Brief', buildBrief(result))}
                >
                  Copy brief
                </button>
                <button className="button button-quiet compact" onClick={() => downloadBrief('md')}>
                  Export .md
                </button>
                <button className="button button-accent compact" onClick={() => window.print()}>
                  Print / PDF
                </button>
              </div>
            )}
            <div className="theme-picker" ref={themePicker}>
              <button
                className="theme-trigger"
                onClick={() => setThemeOpen((open) => !open)}
                aria-expanded={themeOpen}
                aria-haspopup="true"
              >
                <span className="theme-trigger-icon" aria-hidden="true">✦</span>
                <span className="theme-trigger-copy">
                  <small>APPEARANCE</small>
                  <strong>{currentTheme.name}</strong>
                </span>
                <span className={`chevron ${themeOpen ? 'up' : ''}`} aria-hidden="true">⌄</span>
              </button>
              {themeOpen && (
                <div className="theme-popover" role="group" aria-label="Choose a colour theme">
                  <div className="popover-heading">
                    <strong>Choose your atmosphere</strong>
                    <span>5 themes</span>
                  </div>
                  {THEMES.map((option) => (
                    <button
                      key={option.id}
                      className={`theme-option ${theme === option.id ? 'selected' : ''}`}
                      onClick={() => {
                        setTheme(option.id)
                        setThemeOpen(false)
                      }}
                      aria-pressed={theme === option.id}
                    >
                      <span className="theme-swatches" aria-hidden="true">
                        {option.swatches.map((swatch) => (
                          <i key={swatch} style={{ background: swatch }} />
                        ))}
                      </span>
                      <span className="theme-option-copy">
                        <strong>{option.name}</strong>
                        <small>{option.caption}</small>
                      </span>
                      {theme === option.id && (
                        <span className="theme-check" aria-hidden="true">✓</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="top">
          <section className="hero-section">
            <div className="hero-copy">
              <div className="eyebrow">
                <span className="live-dot" /> EVIDENCE-BASED PROJECT INTAKE{' '}
                <span className="eyebrow-divider">/</span> NO GUESSWORK
              </div>
              <h1>
                Make every brief
                <br />
                <span>crystal clear.</span>
              </h1>
              <p>
                Turn a client’s message into a structured, actionable brief. Every fact is traceable. Every gap
                stays visible.
              </p>
              <div className="hero-proof">
                <span className="proof-icon">✓</span>
                <span>Private by design</span>
                <i /> <span>Runs in your browser</span>
                <i /> <span>No AI guesses</span>
              </div>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <div className="visual-orbit orbit-one" />
              <div className="visual-orbit orbit-two" />
              <div className="visual-core">
                <span>BR</span>
                <i className="core-spark spark-one">✦</i>
                <i className="core-spark spark-two">✧</i>
              </div>
              <div className="float-card float-card-top">
                <span className="float-icon confirmed-icon">✓</span>
                <span>
                  <small>DETAIL FOUND</small>
                  <strong>Exact evidence</strong>
                </span>
              </div>
              <div className="float-card float-card-bottom">
                <span className="float-icon unclear-icon">?</span>
                <span>
                  <small>OPEN DECISION</small>
                  <strong>Ready to clarify</strong>
                </span>
              </div>
              <div className="visual-caption">
                <span /> DETERMINISTIC ANALYSIS
              </div>
            </div>
          </section>

          <section className="sample-panel panel" aria-labelledby="samples-title">
            <div className="section-heading sample-heading">
              <div>
                <span className="section-kicker">START WITH A REAL EXAMPLE</span>
                <h2 id="samples-title">Try a sample request</h2>
              </div>
              <span className="sample-count">
                {SAMPLE_REQUESTS.length} PRESETS <span>↗</span>
              </span>
            </div>
            <div className="sample-list">
              {SAMPLE_REQUESTS.map((sample) => (
                <button
                  key={sample.id}
                  className={`sample-chip ${activeSampleId === sample.id ? 'active' : ''}`}
                  onClick={() => chooseSample(sample.id, sample.text)}
                >
                  <span className={`sample-dot ${sample.category}`} />
                  {sample.title}
                  <span className="sample-arrow">↗</span>
                </button>
              ))}
            </div>
          </section>

          <section className="input-panel panel" aria-labelledby="input-title">
            <div className="section-heading input-heading">
              <div className="input-title-wrap">
                <span className="step-number">01</span>
                <div>
                  <span className="section-kicker">THE CLIENT'S WORDS</span>
                  <h2 id="input-title">Paste the original request</h2>
                </div>
              </div>
              <span className={`character-count ${request.length > 2000 ? 'over-limit' : ''}`}>
                {request.length.toLocaleString()} <span>/ 2,000</span>
              </span>
            </div>
            <label className="sr-only" htmlFor="client-request">
              Client request message
            </label>
            <textarea
              id="client-request"
              value={request}
              onChange={(event) => {
                setRequest(event.target.value)
                setActiveSampleId(null)
                setResult(null)
              }}
              placeholder={
                'Paste an email, WhatsApp message, or project note…\n\nExample: “Build a modern website quickly for our bakery.”'
              }
              spellCheck={true}
            />
            <div className="editor-footer">
              <p>
                <span className="privacy-lock">⌑</span> Your request stays in this browser. No data is uploaded.
              </p>
              <div className="editor-actions">
                <button
                  className="button button-quiet"
                  onClick={() => {
                    setRequest('')
                    setActiveSampleId(null)
                    setResult(null)
                    setCheckedDeliverables([])
                    setCheckedQuestions([])
                  }}
                  disabled={!request}
                >
                  Clear text
                </button>
                <button className="button button-accent analyse-button" onClick={() => runAnalysis()}>
                  <span>Analyse request</span>
                  <span className="button-arrow">↗</span>
                </button>
              </div>
            </div>
          </section>

          {result && (
            <section
              className="results-section"
              id="analysis-results"
              aria-labelledby="results-title"
              aria-live="polite"
            >
              <div className="results-heading">
                <div>
                  <span className="section-kicker">02 / ANALYSIS REPORT</span>
                  <h2 id="results-title">Here’s what the request really says.</h2>
                  <p>Evidence first. Assumptions never.</p>
                </div>
                <button className="button button-quiet download-button" onClick={() => downloadBrief('txt')}>
                  ↓ <span>Download .txt</span>
                </button>
              </div>

              <section className="overview-panel panel">
                <div className="overview-title">
                  <span className="overview-spark">✦</span>
                  <div>
                    <span className="section-kicker">CLARITY SNAPSHOT</span>
                    <strong>Project readiness</strong>
                  </div>
                  <span className="overview-tag">{result.meter.confirmedPct}% confirmed</span>
                </div>
                <div
                  className="meter-track"
                  aria-label={`${result.meter.confirmedPct}% confirmed, ${result.meter.unclearPct}% unclear, ${result.meter.missingPct}% missing`}
                >
                  <span className="meter-confirmed" style={{ width: `${result.meter.confirmedPct}%` }} />
                  <span className="meter-unclear" style={{ width: `${result.meter.unclearPct}%` }} />
                  <span className="meter-missing" style={{ width: `${result.meter.missingPct}%` }} />
                </div>
                <div className="meter-legend">
                  <div>
                    <i className="legend-dot confirmed-dot" />
                    <span>Confirmed</span>
                    <strong>{result.meter.confirmed}</strong>
                  </div>
                  <div>
                    <i className="legend-dot unclear-dot" />
                    <span>Needs clarity</span>
                    <strong>{result.meter.unclear}</strong>
                  </div>
                  <div>
                    <i className="legend-dot missing-dot" />
                    <span>Missing</span>
                    <strong>{result.meter.missing}</strong>
                  </div>
                  <span className="meter-total">{result.meter.total} DECISIONS REVIEWED</span>
                </div>
              </section>

              <section className="field-section">
                <div className="subsection-heading">
                  <div>
                    <span className="section-kicker">STATUS ASSIGNMENT</span>
                    <h3>Seven decisions, one clear view.</h3>
                  </div>
                  <span className="subsection-note">Status is based only on stated evidence.</span>
                </div>
                <div className="field-grid">
                  {result.fields.map((field, index) => (
                    <article
                      className={`field-card field-${field.status}`}
                      key={field.key}
                      style={{ animationDelay: `${index * 45}ms` }}
                    >
                      <div className="field-card-top">
                        <span className={`field-status-dot ${field.status}`} />
                        <span className="field-label">{field.label}</span>
                        <span className={`status-pill ${field.status}`}>{statusText(field.status)}</span>
                      </div>
                      <p className={`field-value ${field.value ? '' : 'empty'}`}>
                        {field.value ?? 'To be confirmed'}
                      </p>
                      {field.unclear.length > 0 && (
                        <div className="field-terms">
                          Flagged:{' '}
                          {field.unclear.map((item) => (
                            <span key={`${field.key}-${item.evidence.start}`}>“{item.term}”</span>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>

              <div className="analysis-grid">
                <section className="panel evidence-panel" aria-labelledby="evidence-title">
                  <div className="panel-title-row">
                    <div>
                      <span className="section-kicker">TEXT SEGMENTATION</span>
                      <h3 id="evidence-title">Evidence from the message</h3>
                    </div>
                    <span className="small-count">{result.segments.length} SEGMENTS</span>
                  </div>
                  <div className="evidence-legend">
                    <span>
                      <i className="legend-dot confirmed-dot" />
                      Concrete detail
                    </span>
                    <span>
                      <i className="legend-dot unclear-dot" />
                      Vague wording
                    </span>
                  </div>
                  <div className="segment-list">
                    {result.segments.map((segment, index) => (
                      <div className="segment-row" key={segment.id}>
                        <span className="segment-index">{String(index + 1).padStart(2, '0')}</span>
                        <p>{renderSegment(segment, result.highlights)}</p>
                      </div>
                    ))}
                  </div>
                  {result.segments.length === 0 && (
                    <p className="empty-note">There are no text segments to show.</p>
                  )}
                  <div className="evidence-footnote">
                    <span>⌁</span> Highlights link directly to the original wording.
                  </div>
                </section>

                <section className="panel facts-panel" aria-labelledby="facts-title">
                  <div className="panel-title-row">
                    <div>
                      <span className="section-kicker">DATA EXTRACTION</span>
                      <h3 id="facts-title">Confirmed facts</h3>
                    </div>
                    <span className="small-count confirmed-count">{result.facts.length} FOUND</span>
                  </div>
                  {result.facts.length ? (
                    <div className="fact-list">
                      {result.facts.map((fact) => (
                        <article className="fact-item" key={`${fact.field}-${fact.evidence.start}`}>
                          <span className="fact-check">✓</span>
                          <div>
                            <span className="fact-label">{fact.label}</span>
                            <p>“{fact.value}”</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-card">
                      <span>◎</span>
                      <p>No concrete details found yet.</p>
                      <small>Facts appear here only when they are stated explicitly.</small>
                    </div>
                  )}
                  {result.unclearItems.length > 0 && (
                    <div className="unclear-block">
                      <div className="unclear-heading">
                        <span className="unclear-symbol">?</span>
                        <div>
                          <strong>Vague wording</strong>
                          <small>
                            {result.unclearItems.length} phrase{result.unclearItems.length === 1 ? '' : 's'} to
                            clarify
                          </small>
                        </div>
                      </div>
                      <div className="unclear-list">
                        {result.unclearItems.map((item) => (
                          <article className="unclear-item" key={`${item.category}-${item.evidence.start}`}>
                            <div>
                              <strong>“{item.term}”</strong>
                              <span className="category-tag">{item.category}</span>
                            </div>
                            <p>{item.reason}</p>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <div className="action-grid">
                <section className="panel deliverables-panel" aria-labelledby="deliverables-title">
                  <div className="panel-title-row">
                    <div>
                      <span className="section-kicker">CONFIRMED SCOPE</span>
                      <h3 id="deliverables-title">Deliverables checklist</h3>
                    </div>
                    <span className="small-count">{result.deliverables.length} ITEMS</span>
                  </div>
                  {result.deliverables.length ? (
                    <div className="deliverable-list">
                      {result.deliverables.map((deliverable, index) => {
                        const id = `${index}-${deliverable}`
                        return (
                          <label
                            className={`check-row ${checkedDeliverables.includes(id) ? 'checked' : ''}`}
                            key={id}
                          >
                            <input
                              type="checkbox"
                              checked={checkedDeliverables.includes(id)}
                              onChange={() => toggleChecked(id, checkedDeliverables, setCheckedDeliverables)}
                            />
                            <span className="custom-checkbox">✓</span>
                            <span>{deliverable}</span>
                            <small>from client</small>
                          </label>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="empty-card compact-empty">
                      <span>＋</span>
                      <p>No deliverable named yet.</p>
                      <small>Ask the client what they need built or created.</small>
                    </div>
                  )}
                  <p className="panel-footnote">Only named deliverables appear here—nothing is inferred.</p>
                </section>

                <section className="panel checklist-panel" aria-labelledby="checklist-title">
                  <div className="panel-title-row">
                    <div>
                      <span className="section-kicker">DECISION CHECKLIST</span>
                      <h3 id="checklist-title">What to ask next</h3>
                    </div>
                    <span className="small-count">{result.checklist.length} OPEN</span>
                  </div>
                  {result.checklist.length ? (
                    <div className="decision-list">
                      {result.checklist.map((item) => (
                        <article
                          className={`decision-card ${checkedQuestions.includes(item.id) ? 'resolved' : ''}`}
                          key={item.id}
                        >
                          <div className="decision-card-head">
                            <span className={`decision-status ${item.status}`}>
                              {item.status === 'unclear' ? 'Clarify' : 'Ask'}
                            </span>
                            <span className="decision-label">{item.label}</span>
                            <PriorityPill item={item} />
                            <label className="asked-control" title="Mark this question as asked">
                              <input
                                type="checkbox"
                                checked={checkedQuestions.includes(item.id)}
                                onChange={() => toggleChecked(item.id, checkedQuestions, setCheckedQuestions)}
                              />
                              <span>Asked</span>
                            </label>
                          </div>
                          <p className="decision-question">{item.question}</p>
                          <p className="decision-why">
                            <span>Why it matters</span>
                            {item.why}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="all-clear">
                      <span>✓</span>
                      <strong>All key decisions are covered.</strong>
                      <p>There are no follow-up questions from this checklist.</p>
                    </div>
                  )}
                </section>
              </div>

              <footer className="report-footer">
                <span className="footer-check">✓</span>
                <span>
                  <strong>Grounded in the original message.</strong> Confirmed details are exact client
                  wording. Missing decisions remain open until the client answers.
                </span>
                <button
                  className="text-button"
                  onClick={() => void copyText('Brief', buildBrief(result))}
                >
                  Copy full brief ↗
                </button>
              </footer>
            </section>
          )}
        </main>

        <footer className="site-footer">
          <span>
            BriefReady <i>·</i> built for clearer client conversations
          </span>
          <span>
            LOCAL ANALYSIS <i className="footer-live-dot" />
          </span>
        </footer>
      </div>

      {toast && (
        <div className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
          <span className="toast-icon">
            {toast.kind === 'success' ? '✓' : toast.kind === 'warning' ? '!' : '×'}
          </span>
          <span>{toast.text}</span>
          <button aria-label="Dismiss notification" onClick={() => setToast(null)}>
            ×
          </button>
        </div>
      )}
    </div>
  )
}
import type { Segment } from './types.ts'

const TERMINATORS = '.!?।'
const LEADING_BULLET = /^(?:[-*•–]\s+|\d+[.)]\s+)/
const BARE_BULLET = /^(?:\d+[.)]|[-*•–])$/

/**
 * Text segmentation: splits the client message into sentences / lines.
 * Offsets always point into the ORIGINAL string, so slices can be used as evidence.
 * Decimals ("$1.5k") and domains ("site.com") are not split because a terminator
 * only ends a sentence when followed by whitespace or end of text.
 */
export function segmentText(input: string): Segment[] {
  const segments: Segment[] = []
  let start = 0

  const push = (end: number): void => {
    const raw = input.slice(start, end)
    const lead = raw.length - raw.trimStart().length
    let text = raw.trim()
    let segStart = start + lead
    if (text && !BARE_BULLET.test(text)) {
      const bullet = LEADING_BULLET.exec(text)
      if (bullet) {
        segStart += bullet[0].length
        text = text.slice(bullet[0].length).trim()
      }
      if (text) {
        segments.push({ id: segments.length, text, start: segStart, end: segStart + text.length })
      }
    }
    start = end
  }

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch === '\n' || ch === '\r') {
      push(i)
      start = i + 1
      continue
    }
    if (TERMINATORS.includes(ch)) {
      let j = i
      while (j + 1 < input.length && TERMINATORS.includes(input[j + 1])) j++
      const next = input[j + 1]
      if (next === undefined || /\s/.test(next)) push(j + 1)
      i = j
    }
  }
  push(input.length)
  return segments
}

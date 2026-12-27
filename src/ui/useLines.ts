import { useEffect, useMemo, useState } from 'react'
import type { Clef, Exercise, Step } from '../music/lessons.ts'
import { allReferences, type References } from '../music/references.ts'
import { leadIn, REFERENCE_WIDTH, type Mark } from './Staff.tsx'
import { barsAround, staffLayout, type Words } from './staff-layout.ts'
import { useSize } from './useSize.ts'

interface Lesson { clef: Clef; exercise: Exercise;
  /** The step to play now. */
  index: number
  /** The steps already played. */
  results: { clean: boolean }[]
  /** Which steps to put a "take care" mark under. */
  careful?: boolean[]
  /** The labels to show, if any. */
  references?: References
  /** Whether anything is written above the notes. */
  hasText: boolean
  /** What is written in words above the staff. */
  words?: Words
  /** Staff units for each step. */
  column: number
  /** Never split this many steps between two lines. */
  together?: number }

/** Shows a lesson one line of music at a time, as large as the space in `box` allows. */
export function useLines({ clef, exercise: { steps, key }, index, results, careful, references, hasText, words, column, together = 1 }: Lesson) {
  const [box, { width, height }] = useSize()
  const labels = useMemo(() => (references ? allReferences(clef, key, references) : []), [clef, key, references])
  const plain = useMemo(() => staffLayout(clef, steps, hasText, [], words).height, [clef, steps, hasText, words])
  const layout = useMemo(() => staffLayout(clef, steps, hasText, labels, words), [clef, steps, hasText, labels, words])
  const { perPage, scale } = fit(width, height, {
    plain, units: layout.height, lead: leadIn(key) + (clef === 'grand' ? 28 : 12), extra: references ? REFERENCE_WIDTH : 0, column, total: steps.length, together,
  })
  // Follows the index with a delay, so a resize re-flows at once but a page turn waits for the last green note to show.
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setShown(index), 350)
    return () => clearTimeout(t)
  }, [index])
  const start = Math.floor(Math.min(shown, steps.length - 1) / perPage) * perPage
  const visible = useMemo(() => {
    const slice: Step[] = steps.slice(start, start + perPage)
    // Keep columns the same width on a short last line.
    while (slice.length < perPage) slice.push({ notes: [] })
    return slice
  }, [steps, start, perPage])
  const bars = useMemo(() => barsAround(steps, start, start + perPage), [steps, start, perPage])
  const marks = useMemo(
    () => visible.map((_, i): Mark => {
      const at = start + i
      return at < index ? (results[at].clean ? 'clean' : 'missed') : at === index ? 'current' : 'todo'
    }),
    [visible, start, index, results],
  )
  const cares = useMemo(() => careful && visible.map((_, i) => !!careful[start + i]), [careful, visible, start])
  return {
    box, width, labels, start, end: Math.min(start + perPage, steps.length), visible,
    /** For `Staff`. Null until the space is known. */
    staff: width > 0 && height > 0 ? { clef, music: key, steps: visible, marks, careful: cares, ...bars, layout, width, references, scale, label: `Music staff, item ${Math.min(index + 1, steps.length)} of ${steps.length}` } : null,
  }
}

interface Needs { units: number;
  /** The same without the reference notes. */
  plain: number
  lead: number;
  /** Space the reference notes add to `lead`. */
  extra: number
  column: number; total: number;
  /** Never split this many steps between two lines. */
  together: number }

/**
 * Make the music as large as the space allows while keeping enough notes in view to read ahead.
 * The number per line ignores the keyboard strip and the reference notes, so showing them never moves the player's place.
 */
function fit(width: number, height: number, { units, plain, lead, extra, column, total, together }: Needs) {
  if (!width || !height) return { perPage: 1, scale: 1 }
  const [fewest, most] = width >= 600 ? [6, 8] : [4, 5]
  const widest = width / (lead + Math.min(fewest, total) * column)
  const roomy = Math.min(widest, (window.innerHeight - 90) / plain)
  const count = Math.max(1, Math.min(total, most, Math.max(fewest, Math.floor((width / roomy - lead) / column))))
  const perPage = Math.max(together, count - (count % together))
  return { perPage, scale: Math.max(0.5, Math.min(width / (lead + extra + perPage * column), height / units)) }
}

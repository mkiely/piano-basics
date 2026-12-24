import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Renderer, Stave } from 'vexflow/bravura'
import type { Clef, Step } from '../music/lessons.ts'
import { signature, type KeyName } from '../music/signatures.ts'
import { fullName, position } from '../music/theory.ts'
import { drawNote, musicFonts } from './Staff.tsx'
import { GRAND_STEP, type StaffLayout } from './staff-layout.ts'

/** Room before the first note for its accidental, in staff units. */
export const BEFORE = 40
/** An accidental is repeated for a note seen again after this many steps, since the first may have scrolled away. */
const REMEMBER = 6

interface Props {
  /** Moved by the caller on every frame. */
  strip: RefObject<HTMLDivElement | null>
  clef: Clef
  music: KeyName
  steps: Step[]
  /** Whether each step was heard. Undefined until it is known. */
  marks: (boolean | undefined)[]
  names: boolean
  layout: StaffLayout
  scale: number
  /** Staff units from one step to the next. */
  gap: number
  /** Two beats for each step, drawn as half notes. */
  long: boolean
}

/** All the notes of a lesson in one long line, without the staff. Drawn once and then only moved, since drawing is slow. */
export function ScrollNotes({ strip, clef, music, steps, marks, names, layout, scale, gap, long }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [fonts, setFonts] = useState(false)
  useEffect(() => { void musicFonts.then(() => setFonts(true)) }, [])

  const { top, height } = layout
  const width = BEFORE * 2 + gap * steps.length
  useLayoutEffect(() => {
    const el = host.current!
    el.replaceChildren()
    if (!fonts) return
    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize(width * scale, height * scale)
    const ctx = renderer.getContext()
    ctx.scale(scale, scale)
    // Only for the height of each note. The lines are drawn once, behind, and stand still.
    const stave = (y: number) => new Stave(0, y, width).setContext(ctx)
    const staves = { treble: stave(top - 40), bass: stave(top - 40 + (clef === 'grand' ? GRAND_STEP : 0)) }
    const last = new Map<number, { alter: number; at: number }>()

    steps.forEach((step, i) => {
      const x = BEFORE + i * gap
      const group = ctx.openGroup('step') as SVGGElement
      group.dataset.step = String(i)
      for (const kind of ['treble', 'bass'] as const) {
        if (clef !== 'grand' && kind !== clef) continue
        const here = step.notes.filter((n) => clef !== 'grand' || n.midi >= 60 === (kind === 'treble'))
        // A held note and a moving one can share a staff only when they are struck apart.
        for (const held of [true, false]) {
          const notes = here.filter((n) => held === !!step.hold?.some((h) => h.midi === n.midi))
          if (!notes.length) continue
          const accidentals = notes.map((n) => {
            const plain = signature[music][n.letter] ?? 0
            const before = last.get(position(n))
            last.set(position(n), { alter: n.alter, at: i })
            return n.alter !== plain || (!!before && before.alter !== n.alter && i - before.at <= REMEMBER)
          })
          drawNote(ctx, staves[kind], kind, notes, held ? 'w' : long ? 'h' : 'q', held ? x - WHOLE : x, accidentals, notes.map(() => INK), INK)
        }
      }
      const text = names ? step.notes.map(fullName).join(' ') : step.label
      if (text) {
        ctx.save()
        ctx.setFont('system-ui, sans-serif', names && step.notes.length > 2 ? 9 : 12, 'bold')
        ctx.setFillStyle(INK)
        ctx.fillText(text, x - ctx.measureText(text).width / 2, 13)
        ctx.restore()
      }
      ctx.closeGroup()
    })
  }, [fonts, clef, music, steps, names, scale, gap, long, top, height, width])

  // Colours change without drawing again.
  useLayoutEffect(() => {
    host.current!.querySelectorAll<SVGGElement>('[data-step]').forEach((g) => {
      const heard = marks[Number(g.dataset.step)]
      if (heard === undefined) delete g.dataset.mark
      else g.dataset.mark = heard ? 'heard' : 'missed'
    })
  }, [marks, fonts, clef, music, steps, names, scale, gap, long, top, height, width])

  return <div ref={strip} className="scroll-notes" aria-hidden="true"><div ref={host} /></div>
}
const INK = 'var(--note, var(--ink))'
/** `drawNote` centres a quarter note. A whole note is wider, and its middle has to cross the line on the beat too. */
const WHOLE = 2.4

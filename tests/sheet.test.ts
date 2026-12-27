import { expect, test } from 'vitest'
import { readScore } from '../src/music/musicxml.ts'
import { countIn, pulsesFrom, QUARTER, sheetOf, space, tickOf, type Sheet } from '../src/music/sheet.ts'
import type { Piece } from '../src/music/piece.ts'
import { noteXml, parse, scoreXml, TWO_STAVES } from './xml.ts'

const FULL = { low: 21, high: 108 }
const back = (by: number) => `<backup><duration>${by}</duration></backup>`
const n = (pitch: string, duration: number, type = '', { voice = 1, after = '', ...more }: { voice?: number; after?: string; staff?: number; chord?: boolean } = {}) =>
  noteXml(pitch, duration, { ...more, after: `<voice>${voice}</voice>${type && `<type>${type}</type>`}${after}` })
const timed = (time: string, divisions = 2) => ({ attributes: `<divisions>${divisions}</divisions><time><beats>${time.split('/')[0]}</beats><beat-type>${time.split('/')[1]}</beat-type></time>${TWO_STAVES}` })
function piece(...args: Parameters<typeof scoreXml>): Piece {
  const score = readScore(parse(scoreXml(...args)))
  if (!score.ok) throw new Error(score.message)
  return score.parts[0].piece
}
const sheet = (...args: Parameters<typeof scoreXml>): Sheet => sheetOf(piece(...args), FULL)!
const lengths = (s: Sheet, staff = 'treble') => s.bars.map((b) => b.marks.filter((m) => m.staff === staff).map((m) => `${m.length}${m.notes.length ? '' : 'r'}`).join(' '))

test('lengths, dots and rests are kept as written', () => {
  const s = sheet([n('C5', 3, 'quarter', { after: '<dot/>' }) + n('D5', 1, 'eighth') + n('', 2, 'quarter') + n('E5', 2, 'quarter')], timed('4/4'))
  expect(lengths(s)).toEqual(['qd 8 qr q'])
  expect(s.bars[0].marks.map((m) => m.at)).toEqual([0, 1.5, 2, 3])
  expect(s).toMatchObject({ clef: 'treble', total: 4, beat: 1, stepsAt: [0, 1.5, 3], ends: true })
})
test('lengths are worked out when the file leaves out their names', () => {
  expect(lengths(sheet([n('C5', 9) + n('D5', 3) + n('E5', 4) + n('F5', 4) + n('G5', 4)], timed('4/4', 6)))).toEqual(['qd 8 q q q'])
})
test('a rest for the whole bar is marked, and so is a staff with nothing on it', () => {
  const s = sheet([n('C5', 6) + back(6) + n('C3', 6, '', { staff: 2 }), n('', 6) + back(6) + n('C3', 6, '', { staff: 2 }), n('C5', 6)], timed('3/4'))
  expect(s.bars.map((b) => b.marks.map((m) => [m.staff, !!m.whole]))).toEqual([
    [['treble', false], ['bass', false]], [['treble', true], ['bass', false]], [['treble', false], ['bass', true]]])
})
test('ties are written again but struck once', () => {
  const tie = (type: string) => ({ after: `<tie type="${type}"/>` })
  const s = sheet([n('F#4', 8, 'whole', tie('start')), n('F#4', 4, 'half', tie('stop')) + n('F#4', 4, 'half')], timed('4/4'))
  expect(s.bars.flatMap((b) => b.marks.flatMap((m) => m.notes.map(({ note: _, ...rest }) => rest)))).toEqual([
    { accidental: true, tie: true }, { accidental: false, tied: true }, { accidental: true }])
  expect(s.stepsAt).toEqual([0, 6])
})
test('accidentals last for the bar on their own line, and are written again after it', () => {
  const s = sheet([n('F#4', 2) + n('F#4', 2) + n('F#5', 2) + n('F4', 2), n('F4', 2) + n('F#5', 6), n('F5', 2) + n('F4', 6)], timed('4/4'))
  expect(s.bars.map((b) => b.marks.map((m) => m.notes[0].accidental))).toEqual([[true, false, true, true], [false, true], [true, false]])
})
test('voices that share a staff point away from each other', () => {
  const s = sheet([n('C4', 8, 'whole', { voice: 2 }) + back(8) + n('E4', 4, 'half') + n('G4', 4, 'half'), n('C6', 4) + n('C4', 4)], timed('4/4'))
  expect(s.bars[0].marks.map((m) => [m.stem, m.shares])).toEqual([[-1, true], [1, true], [1, true]])
  expect(s.bars[1].marks.map((m) => [m.stem, m.shares])).toEqual([[-1, false], [1, false]])
})
test('beams come from the file, and are worked out only when it has none', () => {
  const beam = (type: string) => ({ after: `<beam number="1">${type}</beam>` })
  const groups = (s: Sheet) => s.bars[0].marks.map((m) => m.beam)
  const own = groups(sheet([n('C5', 1, 'eighth', beam('begin')) + n('C5', 1, 'eighth', beam('continue')) + n('C5', 1, 'eighth', beam('end')) + n('C5', 1, 'eighth')], timed('2/4')))
  expect(own[0]).toBeDefined()
  expect(own).toEqual([own[0], own[0], own[0], undefined])
  const eighths = (count: number, time: string) => groups(sheet([n('C5', 1).repeat(count)], timed(time)))
  expect(eighths(4, '2/4')).toEqual([1, 1, 2, 2])
  expect(eighths(6, '6/8')).toEqual([1, 1, 1, 2, 2, 2])
  expect(eighths(3, '3/8')).toEqual([1, 1, 1])
})
test('triplets keep their number and line up with other voices', () => {
  const third = (pitch: string, end = '') => n(pitch, 2, 'eighth', { after: `<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>${end && `<notations><tuplet type="${end}"/></notations>`}` })
  const s = sheet([third('C5', 'start') + third('D5') + third('E5', 'stop') + n('F5', 6, 'quarter') + back(12) + n('C3', 12, 'half', { staff: 2 })], timed('2/4', 6))
  const [a, b, c, d] = s.bars[0].marks.map((m) => m.tuplet)
  expect(a?.count).toBe(3)
  expect([b?.id, c?.id, d]).toEqual([a?.id, a?.id, undefined])
  expect(s.stepsAt).toEqual([0, 1 / 3, 2 / 3, 1])
})
test('a chord that crosses the staves is written on both', () => {
  const s = sheet([n('C3', 8, 'whole', { staff: 2 }) + n('E4', 8, 'whole', { chord: true, staff: 1 })], timed('4/4'))
  expect(s.bars[0].marks.map((m) => [m.staff, m.notes.length])).toEqual([['treble', 1], ['bass', 1]])
})
test('some bars start at zero, with their own time, key and tempo', () => {
  const p = piece(['<direction><sound tempo="60"/></direction>' + n('C5', 8), '<attributes><time><beats>6</beats><beat-type>8</beat-type></time></attributes><direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>50</per-minute></metronome></direction-type></direction>' + n('D5', 6), n('E5', 6)], timed('4/4'))
  expect(sheetOf(p, FULL)).toMatchObject({ beat: 1, marked: 60, bars: [{ newTime: false }, { newTime: true, time: [6, 8] }, { newTime: false }] })
  expect(sheetOf(p, FULL, 1, 1)).toMatchObject({ beat: 1.5, marked: 50, total: 3, stepsAt: [0], ends: false, bars: [{ number: 2, at: 0, newTime: false }] })
})
test('notes the piano lacks become rests, and very low ones stay', () => {
  const p = piece([n('C1', 4) + n('C5', 4)], timed('4/4'))
  expect(sheetOf(p, FULL)!.steps.map((s) => s.notes[0].midi)).toEqual([24, 72])
  const small = sheetOf(p, { low: 48, high: 84 })!
  expect(small.offKeyboard).toBe(1)
  expect(small.steps).toHaveLength(1)
})
test('music from before rhythm was kept has no sheet', () => {
  const { written: _, ...old } = piece([n('C4', 8)])
  expect(sheetOf(old, FULL)).toBeNull()
})

test('counts the beats of each time, and into a short first bar', () => {
  const s = sheet([n('C5', 2), n('C5', 8), '<attributes><time><beats>6</beats><beat-type>8</beat-type></time></attributes>' + n('D5', 6)], { ...timed('4/4'), first: 'number="0" implicit="yes"' })
  expect(pulsesFrom(s.bars, 0)).toEqual([{ at: 0, inBar: 3 }, ...[0, 1, 2, 3].map((i) => ({ at: 1 + i, inBar: i })), { at: 5, inBar: 0 }, { at: 6.5, inBar: 1 }])
  expect(countIn(s.bars[0]).map((p) => p.inBar)).toEqual([0, 1, 2, 3, 0, 1, 2])
  expect(countIn(s.bars[0]).at(-1)!.at).toBe(-1)
  // Two beats are too few to get ready in.
  expect(countIn(s.bars[2]).map((p) => p.at)).toEqual([-1, 0.5, 2, 3.5])
  expect(tickOf(pulsesFrom(s.bars, 0))).toBeCloseTo(0.5)
  expect(tickOf(pulsesFrom(s.bars, 2))).toBeCloseTo(1.5)
})
test('the music always moves forward, and notes keep apart', () => {
  const s = sheet([n('C5', 8), Array.from({ length: 16 }, (_, i) => n(i % 2 ? 'C#5' : 'C5', 0.5, '16th')).join(''), n('C5', 8)], timed('4/4'))
  const { x, perQuarter } = space(s, false)
  const at = s.bars[1].marks.map((m) => x(m.at))
  for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(18)
  for (let q = -4; q < s.total + 2; q += 0.05) expect(x(q + 0.05)).toBeGreaterThan(x(q))
  expect(x(2) - x(1)).toBeCloseTo(perQuarter)
  const chords = sheet([(n('C5', 1) + n('E5', 1, '', { chord: true }) + n('G5', 1, '', { chord: true })).repeat(8)], timed('4/4'))
  expect(space(chords, true).x(4)).toBeGreaterThan(space(chords, false).x(4))
  // Names are centred, so a wide one needs room on both sides.
  const mixed = sheet([n('C5', 1) + n('C5', 1) + n('E5', 1, '', { chord: true }) + n('G5', 1, '', { chord: true }) + n('B5', 1, '', { chord: true })], timed('4/4'))
  expect(space(mixed, true).x(0.5)).toBeGreaterThan(space(mixed, false).x(0.5))
})
test('saved times are whole numbers', () => {
  expect(piece([n('C5', 1).repeat(7)], timed('4/4', 7)).written!.marks.every((m) => Number.isInteger(m.at) && m.lasts === QUARTER / 7)).toBe(true)
})

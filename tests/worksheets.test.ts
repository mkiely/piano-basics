import { expect, test } from 'vitest'
import { MAJOR_FINGERS, scaleFingers } from '../src/music/fingering.ts'
import { chordsIn, FLAT_KEYS, INTERVALS, ORDER, relative, SHARP_KEYS, size } from '../src/music/harmony.ts'
import { levels } from '../src/music/path.ts'
import { keyTitle, signature } from '../src/music/signatures.ts'
import { fullName, isBlack, note, ORDINAL, pitchName, position, scale } from '../src/music/theory.ts'
import { topics } from '../src/music/topics.ts'
import { isSheet, MOST_SHEETS, worksheet } from '../src/music/worksheets.ts'

const SHEETS = [...Array.from({ length: 150 }, (_, i) => i + 1), 4821, MOST_SHEETS]
const all = (level: number, title: string) => SHEETS.flatMap((sheet) => worksheet(level, sheet).find((s) => s.title === title)!.questions)

test('every sheet is full, has an answer to everything and asks nothing twice', () => {
  for (const { id } of levels) {
    const counts = new Set<string>()
    for (const sheet of SHEETS) {
      const sections = worksheet(id, sheet)
      counts.add(sections.map((s) => s.questions.length).join())
      for (const { title, questions } of sections) {
        expect(new Set(questions.map(({ answer, ...q }) => JSON.stringify(q))).size, `${id} ${title} ${sheet}`).toBe(questions.length)
        for (const q of questions) {
          expect(q.answer, `${id} ${title}`).toMatch(/\S/)
          expect(q.answer).not.toMatch(/undefined|NaN/)
          expect(q.ask ?? q.music ?? q.marked ?? q.symbol, `${id} ${title}`).toBeDefined()
        }
      }
    }
    // The same on every sheet, so none runs out of different questions or grows past its page.
    expect(counts.size, `level ${id}: ${[...counts]}`).toBe(1)
  }
})
test('a sheet number always gives the same questions, and its neighbour others', () => {
  expect(worksheet(3, 77)).toEqual(worksheet(3, 77))
  expect(worksheet(3, 78)).not.toEqual(worksheet(3, 77))
  expect([1, MOST_SHEETS, 0, MOST_SHEETS + 1, 1.5].map(isSheet)).toEqual([true, true, false, false, false])
})

test('answers about drawn notes match the drawing', () => {
  for (const { music, answer } of all(2, 'Landmark notes')) expect(answer).toBe(fullName(music!.steps[0].notes[0]))
  for (const { music, answer } of all(2, 'Step or skip')) {
    const [a, b] = music!.steps.map((s) => position(s.notes[0]))
    expect(answer).toBe({ 1: 'step up', 2: 'skip up', [-1]: 'step down', [-2]: 'skip down' }[b - a])
  }
  for (const { music, answer } of all(3, 'Intervals')) expect(['2nd', '3rd', '4th', '5th'].indexOf(answer) + 1).toBe(position(music!.steps[0].notes[1]) - position(music!.steps[0].notes[0]))
  for (const { music, answer } of all(4, 'Use the signature')) expect(answer).toBe(pitchName(music!.steps[0].notes[0]))
})
test('bars add up', () => {
  const beats: Record<string, number> = { eighth: 0.5, quarter: 1, half: 2, 'dotted half': 3 }
  for (const { ask, answer } of all(3, 'Fill the bar')) {
    const [time, notes] = ask!.split('/4: ')
    expect(notes.replace(/ \+$/, '').split(' + ').reduce((sum, n) => sum + beats[n], beats[answer])).toBe(Number(time))
  }
  const counts = new Map(all(3, 'Count them').map((q) => [q.ask, q.answer]))
  expect([counts.get('Eighth notes in 6/8'), counts.get('Quarter notes in 6/8'), counts.get('Sixteenth notes in 3/4')]).toEqual(['6', '3', '12'])
})
test('a few answers known by heart', () => {
  const answer = (level: number, title: string, ask: string) => all(level, title).find((q) => q.ask === ask)?.answer
  expect(answer(5, 'Spell the chords', 'D major')).toBe('D F♯ A')
  expect(answer(5, 'Spell the chords', 'F minor')).toBe('F A♭ C')
  expect(answer(6, 'Around the circle', 'The key a fifth above D')).toBe('A')
  expect(answer(6, 'Around the circle', 'The key a fifth below F')).toBe('B♭')
  expect(answer(6, 'Around the circle', 'Sharps or flats in E major')).toBe('4 sharps')
  expect(answer(7, 'Relative keys', 'G major')).toBe('E minor')
  expect(answer(7, 'Relative keys', 'C minor')).toBe('E♭ major')
  expect(answer(7, 'The raised 7th', 'D minor')).toBe('C♯')
  expect(answer(8, 'Name the chord', 'IV in B♭ major')).toBe('E♭')
  expect(answer(8, 'Name the numeral', 'Em in G major')).toBe('vi')
  expect(answer(8, 'Seventh chords', 'D7, the V7 of G')).toBe('D F♯ A C')
  expect(answer(8, 'Look back', 'E♭ major')).toBe('B♭ E♭ A♭')
  expect(answer(4, 'Half or whole step', 'E up to F')).toBe('half')
})

test('the rules on the key signature page name every key', () => {
  const at = (l: string) => 'CDEFGAB'.indexOf(l)
  SHARP_KEYS.forEach((key, i) => {
    expect(Object.keys(signature[key]).map(Number).sort()).toEqual([...ORDER.sharps].slice(0, i + 1).map(at).sort())
    // A half step above the last sharp.
    const last = note(`${ORDER.sharps[i]}#4`)
    expect((note(`${key}4`).midi - last.midi + 12) % 12).toBe(1)
  })
  FLAT_KEYS.forEach((key, i) => {
    expect(Object.keys(signature[key]).map(Number).sort()).toEqual([...ORDER.flats].slice(0, i + 1).map(at).sort())
    // The last flat but one.
    if (i) expect(key).toBe(`${ORDER.flats[i - 1]}b`)
  })
  expect([relative('C'), relative('Eb'), relative('F#m')].map(keyTitle)).toEqual(['A minor', 'C minor', 'A major'])
})
test('chords in a key have the usual numerals', () => {
  expect(chordsIn('G').map((c) => `${c.numeral} ${c.label}`)).toEqual(['I G', 'ii Am', 'iii Bm', 'IV C', 'V D', 'vi Em', 'vii° F♯°'])
  expect(chordsIn('Am').map((c) => c.label)).toEqual(['Am', 'B°', 'C', 'Dm', 'E', 'F', 'G'])
})
test('intervals are spelled as their number says', () => {
  expect(INTERVALS.map((i) => pitchName(i.to)).join(' ')).toBe('D♭ D E♭ E F F♯ G A♭ A B♭ B C')
  for (const { name, from, to } of INTERVALS) if (name !== 'Tritone') expect(name.toLowerCase()).toContain(ORDINAL[size(from, to)])
})

test('the scale fingers put the fourth finger where the published chart does, and no thumb on a black key', () => {
  const FOURTH: Record<string, [left: string, right: string]> = { C: ['D', 'B'], G: ['A', 'F♯'], D: ['E', 'C♯'], A: ['B', 'G♯'], E: ['F♯', 'D♯'], F: ['G', 'B♭'],
    B: ['F♯', 'A♯'], Db: ['G♭', 'B♭'], Eb: ['A♭', 'B♭'], Gb: ['G♭', 'B♭'], Ab: ['D♭', 'B♭'], Bb: ['E♭', 'B♭'] }
  expect(MAJOR_FINGERS.map((f) => f.tonic).sort()).toEqual(Object.keys(FOURTH).sort())
  for (const { tonic, left, right } of MAJOR_FINGERS) {
    const notes = scale(note(`${tonic}4`), 'major')
    for (const [i, fingers] of [left, right].entries()) {
      expect(fingers.length).toBe(8)
      // Not the very first note, where a scale of more than one octave would use another finger.
      expect(notes.filter((_, n) => fingers[n] === 4 && (n > 0 || fingers[7] === 4)).map(pitchName), `${tonic} ${i}`).toContain(FOURTH[tonic][i])
      fingers.forEach((f, n) => { if (f === 1) expect(isBlack(notes[n].midi), tonic).toBe(false) })
    }
    // The lessons agree, where they show fingers.
    for (const [hand, fingers] of [['left', left], ['right', right]] as const) expect(scaleFingers(note(`${tonic}4`), hand) ?? fingers).toEqual(fingers)
  }
})
test('every theory page but the staff paper belongs to one level', () => {
  expect(levels.flatMap((l) => l.theory).sort()).toEqual(topics.map((t) => t.id).filter((id) => id !== 'staff-paper').sort())
})

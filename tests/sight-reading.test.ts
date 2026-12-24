import { describe, expect, test } from 'vitest'
import { lessons, type Context } from '../src/music/lessons.ts'
import { keyTitle, notesIn, SIGHT_KEYS, signature, signatureTitle, tonicLetter, type KeyName } from '../src/music/signatures.ts'
import { fullName, note, position, scale } from '../src/music/theory.ts'
import { pianoRange } from '../src/piano.ts'
import { describeSignatureMiss, practiseRepeats, recordMistakes, signatureMisses, type Outcome } from '../src/progress.ts'
import { play, render, rng } from './piano.ts'

const context = (seed: number, change: Partial<Context> = {}): Context => ({ random: rng(seed), length: 20, weight: () => 0, range: { low: 21, high: 108 }, ...change })
const sight = lessons.filter((l) => l.id.startsWith('sight-') && l.clef !== 'grand')
const outcome = (name: string, ...wrong: string[]): Outcome => ({ step: { notes: [note(name)] }, clean: !wrong.length, ms: 1000, wrong: wrong.map(note), helped: false, skipped: false })

describe('key signatures', () => {
  test('exist for all thirty keys', () => {
    expect(Object.keys(signature).length).toBe(30)
    expect([signature.C, signature.Am, signature.D, signature.Bb, signature.Cm]).toEqual([{}, {}, { 3: 1, 0: 1 }, { 6: -1, 2: -1 }, { 6: -1, 2: -1, 5: -1 }])
    expect([Object.keys(signature['C#']).length, Object.keys(signature.Abm).length]).toEqual([7, 7])
  })
  test('give each major key the notes of its scale', () => {
    for (const key of Object.keys(signature).filter((k) => !k.endsWith('m')) as KeyName[])
      expect(notesIn(key, tonicLetter(key), 4, 8).map(fullName), key).toEqual(scale(note(`${key}4`), 'major').map(fullName))
    expect(notesIn('F#m', 3, 4, 8).map(fullName)).toEqual(['F♯4', 'G♯4', 'A4', 'B4', 'C♯5', 'D5', 'E5', 'F♯5'])
  })
  test('are named in words', () => {
    expect([keyTitle('Bb'), keyTitle('F#m'), keyTitle('Bbm'), keyTitle('Am')]).toEqual(['B♭ major', 'F♯ minor', 'B♭ minor', 'A minor'])
    expect([signatureTitle('Bb'), signatureTitle('G'), signatureTitle('C')]).toEqual(['2 flats', '1 sharp', 'no sharps or flats'])
  })
})

describe.each(sight.map((l) => [l.id, l] as const))('%s', (id, lesson) => {
  test.each(SIGHT_KEYS)('in %s reads like music and uses the signature', (key) => {
    let previous = ''
    const moves: number[] = []
    for (let seed = 1; seed <= 40; seed++) {
      const { key: got, steps } = lesson.generate(context(seed, { key, length: seed % 2 ? 40 : 10 }))!
      const notes = steps.map((s) => s.notes[0])
      expect(got).toBe(key)
      for (const n of notes) expect(n.alter + 0).toBe(signature[key][n.letter] ?? 0)
      const at = notes.map(position)
      expect(Math.max(...at) - Math.min(...at)).toBeLessThanOrEqual(!id.startsWith('sight-octave') ? 4 : 7)
      expect([Math.min(...at) >= position(note(lesson.clef === 'bass' ? 'F2' : 'C4')), Math.max(...at) <= position(note(lesson.clef === 'bass' ? 'C4' : 'G5'))]).toEqual([true, true])
      const home = [tonicLetter(key), (tonicLetter(key) + 4) % 7]
      expect(home).toContain(notes[0].letter)
      expect(home).toContain(notes.at(-1)!.letter)
      if (Object.keys(signature[key]).length)
        for (let i = 0; i < notes.length; i += 10) expect(notes.slice(i, i + 10).some((n) => n.alter)).toBe(true)
      const line = at.slice(1).map((p, i) => p - at[i])
      line.forEach((move, i) => {
        expect(Math.abs(move)).toBeLessThanOrEqual(!id.startsWith('sight-octave') ? 2 : 4)
        // A leap turns back by a step.
        if (Math.abs(move) > 2 && i + 1 < line.length) expect(line[i + 1]).toBe(-Math.sign(move))
      })
      moves.push(...line.map(Math.abs))
      expect(at.join()).not.toBe(previous)
      previous = at.join()
    }
    const steps = moves.filter((m) => m === 1).length / moves.length
    expect(steps).toBeGreaterThan(0.6)
    expect(steps).toBeLessThan(0.9)
  })
  test('a surprise covers every key', () => {
    expect(new Set(Array.from({ length: 200 }, (_, i) => lesson.generate(context(i + 1))!.key)).size).toBe(SIGHT_KEYS.length)
  })
  test('needs a small keyboard to reach the key', () => {
    const range = pianoRange({ keys: 25, lowest: 48 })
    for (let seed = 1; seed <= 20; seed++) expect(lesson.generate(context(seed, { range }))).not.toBeNull()
    expect(lesson.generate(context(1, { range, key: 'C' }))).not.toBeNull()
    expect(lesson.generate(context(1, { range, key: 'A' })) === null).toBe(id.startsWith('sight-octave'))
  })
  test.each(['Eb', 'F#m', 'Bb'] as const)('in %s can be played by ear', (key) => {
    const steps = lesson.generate(context(5, { key, length: 12 }))!.steps.map((s) => s.notes.map((n) => n.midi))
    const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.4 + i * 0.9, midi, release: 1.05 + i * 0.9 })))
    expect(play(steps, render(strikes, 0.8 + steps.length * 0.9, { seed: 11 }))).toMatchObject({ step: steps.length, wrong: [] })
  })
})

test('missed notes come up more', () => {
  const lesson = sight.find((l) => l.id === 'sight-five')!
  const share = (weight: number) => {
    const all = Array.from({ length: 200 }, (_, i) => lesson.generate(context(i + 1, { key: 'D', weight: (m) => (m === note('F#4').midi ? weight : 0) }))!.steps).flat()
    return all.filter((s) => s.notes[0].midi === note('F#4').midi).length / all.length
  }
  expect(share(4)).toBeGreaterThan(share(0) * 1.05)
})
test('names the notes the player forgot to raise or lower', () => {
  const run = [outcome('F#4', 'F4', 'F4'), outcome('F#5', 'G5', 'F5'), outcome('C#5', 'C5'), outcome('C#5', 'D5'), outcome('G4', 'G#4'), outcome('F#4')]
  expect(signatureMisses(run, 'D')).toEqual([{ name: 'F♯', times: 2 }, { name: 'C♯', times: 1 }])
  // There the sharp was written beside the note.
  expect(signatureMisses(run, 'C')).toEqual([])
  expect(describeSignatureMiss({ name: 'F♯', times: 4 })).toBe('You missed the F♯ 4 times. The key signature makes every F an F♯.')
  expect(describeSignatureMiss({ name: 'B♭', times: 1 })).toBe('You missed the B♭ once. The key signature makes every B a B♭.')
})
test('repeated mistakes are practised in a key that has them', () => {
  const [lesson] = sight
  const run = [outcome('Eb5', 'E5'), outcome('Bb4', 'B4')]
  const mistakes = recordMistakes(recordMistakes({}, lesson, [...run, ...run]), lesson, run)
  for (const key of [undefined, 'D'] as const) expect(signature[practiseRepeats(lesson, mistakes, context(1, { key }))!.key]).toMatchObject({ 6: -1, 2: -1 })
})

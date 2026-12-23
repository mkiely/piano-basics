import { expect, test } from 'vitest'
import { blackGroups, keyNames, keyShapes, spokenKey } from '../src/music/keys.ts'
import { isBlack, note } from '../src/music/theory.ts'

const midi = (name: string) => note(name).midi

test('white keys have one name and black keys have two', () => {
  const names = Array.from({ length: 12 }, (_, i) => keyNames(60 + i).join('/'))
  expect(names.join(' ')).toBe('C C♯/D♭ D D♯/E♭ E F F♯/G♭ G G♯/A♭ A A♯/B♭ B')
  expect(keyNames(midi('Bb2'))).toEqual(['A♯', 'B♭'])
  expect(spokenKey(midi('F#4'))).toBe('F sharp or G flat')
  expect(spokenKey(midi('F4'))).toBe('F')
})
test('C is just left of each group of two black keys, and F of each group of three', () => {
  const groups = blackGroups(midi('C3'), midi('B5'))
  expect(groups.map((g) => (g.to - g.from) / 2 + 1)).toEqual([2, 3, 2, 3, 2, 3])
  expect(groups.map((g) => keyNames(g.from - 1)[0])).toEqual(['C', 'F', 'C', 'F', 'C', 'F'])
  expect(groups.map((g) => keyNames(g.to + 1)[0])).toEqual(['E', 'B', 'E', 'B', 'E', 'B'])
})
test('black keys sit over the line between their white neighbours', () => {
  // Starting on A checks that nothing depends on starting on C.
  const shapes = keyShapes(midi('A3'), midi('E5'))
  expect(shapes.at(-1)!.to).toBe(shapes.filter((k) => !k.black).length)
  shapes.forEach((k, i) => {
    expect(k.black).toBe(isBlack(k.midi))
    if (!k.black) return
    expect((k.from + k.to) / 2).toBeCloseTo(shapes[i - 1].to)
    expect(shapes[i + 1].from).toBe(shapes[i - 1].to)
  })
})

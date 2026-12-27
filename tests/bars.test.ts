import { expect, test } from 'vitest'
import type { Step } from '../src/music/lessons.ts'
import { note } from '../src/music/theory.ts'
import { barsAround } from '../src/ui/staff-layout.ts'

const step = (name: string, bar?: number): Step => ({ notes: [note(name)], ...(bar !== undefined && { bar }) })
const music = [step('C4', 1), step('F#4'), step('F4'), step('G4', 2), step('A4')]

test('a line that stops partway through a bar has no bar line at its end', () => {
  expect(barsAround(music, 0, 2)).toEqual({ earlier: [], endsBar: false })
})
test('the next line knows the notes its first bar began with', () => {
  expect(barsAround(music, 2, 4)).toEqual({ earlier: music.slice(0, 2), endsBar: false })
})
test('a line can end with a bar, and the last one always does', () => {
  expect(barsAround(music, 0, 3)).toEqual({ earlier: [], endsBar: true })
  expect(barsAround(music, 3, 8)).toEqual({ earlier: [], endsBar: true })
})
test('lessons have no bars', () => {
  expect(barsAround([step('C4'), step('D4')], 0, 1)).toEqual({})
})

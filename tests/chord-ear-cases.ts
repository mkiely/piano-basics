import { expect, test } from 'vitest'
import { fullName } from '../src/music/theory.ts'
import { followed } from './heard-cases.ts'
import { make, midis } from './made.ts'
import { play, render } from './piano.ts'

/** Every different thing a lesson asks for. */
const everything = (id: string) => [...new Map(Array.from({ length: 40 }, (_, i) => make(id, i + 1, { length: 40 }).steps).flat()
  .map((s) => [s.notes.map(fullName).join(' '), midis(s)])).values()]

/** One part of the chords of a lesson. Kept in several test files, which run in parallel. */
export const tellsChords = (id: string, part = 0, parts = 1) =>
  test(`every chord of ${id} can be told by ear, and none passes with a note missing`, () => {
    const all = everything(id)
    expect(all.length).toBeGreaterThanOrEqual(9)
    if (!part) followed(all)
    for (const chord of all.filter((_, i) => i % parts === part)) for (const missing of chord)
      expect(play([chord], render(chord.filter((m) => m !== missing).map((midi) => ({ at: 0.4, midi })), 1.8)).step, `${chord} without ${missing}`).toBe(0)
  })

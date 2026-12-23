import { chord, note, type Quality } from '../src/music/theory.ts'
import { render } from './piano.ts'

export const chords: number[][] = []
for (const quality of ['major', 'minor', 'dom7'] as Quality[])
  for (const root of ['C3', 'F3', 'A3', 'C4', 'Eb4', 'G4'])
    for (const inversion of [0, 1, 2]) chords.push(chord(note(root), quality, inversion).notes.map((n) => n.midi))

export const strike = (notes: number[], seed: number) =>
  render(notes.map((midi, i) => ({ at: 0.3 + i * 0.015, midi, gain: 0.6 + ((seed * (i + 3)) % 7) / 10 })), 1.5, { seed })


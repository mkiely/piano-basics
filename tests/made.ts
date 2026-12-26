import { lessons, type Context, type Step } from '../src/music/lessons.ts'
import { rng } from './piano.ts'

/** For a player with a full-size piano and nothing to repeat. */
export const context = (seed: number, change: Partial<Context> = {}): Context => ({ random: rng(seed), length: 20, weight: () => 0, range: { low: 21, high: 108 }, ...change })
export const find = (id: string) => lessons.find((l) => l.id === id)!
export const make = (id: string, seed = 1, change?: Partial<Context>) => find(id).generate(context(seed, change))!
export const midis = (s: Step) => s.notes.map((n) => n.midi)

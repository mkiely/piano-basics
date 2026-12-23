import { test } from 'vitest'
import { followsHeld } from './held-cases.ts'

test.each([0.8, 1.5])('chord-melody is followed at %f seconds a step', (gap) => followsHeld('chord-melody', gap))

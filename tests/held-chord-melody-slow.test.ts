import { test } from 'vitest'
import { followsHeld } from './held-cases.ts'

// Slow players matter too: the held notes fade while the next one is being read.
test.each([3])('chord-melody is followed at %f seconds a step', (gap) => followsHeld('chord-melody', gap))

import { test } from 'vitest'
import { followsHeld } from './held-cases.ts'

test.each([0.8, 1.5])('holding is followed at %f seconds a step', (gap) => followsHeld('holding', gap))

import { test } from 'vitest'
import { expectNoFalseChords, UNEVEN } from './rough-cases.ts'

test('rejects chords with a missing note on a uneven piano', () => expectNoFalseChords(UNEVEN, 'missing'))

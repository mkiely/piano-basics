import { test } from 'vitest'
import { expectNoFalseChords, VERY_UNEVEN } from './rough-cases.ts'

test('rejects chords with a wrong note on a very uneven piano', () => expectNoFalseChords(VERY_UNEVEN, 'wrong'))

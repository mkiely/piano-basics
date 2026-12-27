import { expect, test } from 'vitest'
import { chords } from './chord-cases.ts'
import { missed, VERY_UNEVEN } from './rough-cases.ts'

test('hears most chords on a very uneven piano', () => {
  expect(missed(VERY_UNEVEN).length).toBeLessThanOrEqual(chords.length * 0.2)
})

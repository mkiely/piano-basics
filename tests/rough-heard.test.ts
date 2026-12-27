import { expect, test } from 'vitest'
import { missed, UNEVEN } from './rough-cases.ts'

// On an iPad at a real piano, one note of a chord often went unheard. Some of these chords have a note too quiet for anyone to hear.
test('hears nearly every chord on an uneven piano', () => {
  expect(missed(UNEVEN).length).toBeLessThanOrEqual(2)
})

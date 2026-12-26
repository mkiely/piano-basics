import { expect, test } from 'vitest'
import { groups, lessons } from '../src/music/lessons.ts'
import { levels } from '../src/music/path.ts'
import { rhythmKinds } from '../src/music/tapping.ts'
import { topics } from '../src/music/topics.ts'
import { canReload, parseRoute } from '../src/route.ts'

test('finds every group and lesson by address', () => {
  for (const group of groups) expect(parseRoute(`#/group/${group.id}`)).toEqual({ page: 'group', group })
  for (const lesson of lessons) expect(parseRoute(`#/${lesson.id}`)).toEqual({ page: 'lesson', lesson })
  for (const lesson of lessons) {
    expect(parseRoute(`#/progress/${lesson.id}`)).toEqual({ page: 'progress', lesson })
    expect(parseRoute(`#/${lesson.id}/repeats`)).toEqual({ page: 'lesson', lesson, repeats: true })
    expect(parseRoute(`#/${lesson.id}/scroll`)).toEqual({ page: 'lesson', lesson, scroll: true })
  }
  for (const level of levels) {
    expect(parseRoute(`#/path/${level.id}`)).toEqual({ page: 'path', level })
    expect(parseRoute(`#/path/${level.id}/test`)).toEqual({ page: 'test', level })
    expect(parseRoute(`#/path/${level.id}/print/4821`)).toEqual({ page: 'packet', level, sheet: 4821 })
    expect(parseRoute(`#/path/${level.id}/${lessons[0].id}`)).toEqual({ page: 'lesson', lesson: lessons[0], level })
  }
  expect(parseRoute('#/path')).toEqual({ page: 'path' })
  for (const topic of topics) expect(parseRoute(`#/theory/${topic.id}`)).toEqual({ page: 'theory', topic })
  expect(parseRoute('#/rhythm')).toEqual({ page: 'rhythm' })
  for (const kind of rhythmKinds) expect(parseRoute(`#/rhythm/${kind.id}`)).toEqual({ page: 'rhythm', kind })
  expect(parseRoute('#/theory')).toEqual({ page: 'theory' })
  expect(parseRoute('#/time')).toEqual({ page: 'time' })
  expect(parseRoute('#/settings')).toEqual({ page: 'settings' })
})
test('finds music the player brought in, and the bars to play', () => {
  expect(parseRoute('#/pieces')).toEqual({ page: 'pieces' })
  expect(parseRoute('#/pieces/mabc12')).toEqual({ page: 'pieces', piece: 'mabc12' })
  expect(parseRoute('#/pieces/mabc12/0-7')).toEqual({ page: 'pieces', piece: 'mabc12', bars: { from: 0, to: 7 } })
  expect(parseRoute('#/pieces/mabc12/7-0')).toEqual({ page: 'pieces', piece: 'mabc12' })
  expect(['#/pieces/a/b', '#/pieces/A!', '#/pieces/a/1-'].map((h) => parseRoute(h).page)).toEqual(['home', 'home', 'home'])
})
test('unknown addresses open the home page', () => {
  for (const hash of ['', '#', '#/', '#/gone', '#/group', '#/group/gone', '#/theory/gone', '#/progress', '#/progress/gone', '#/path/0', '#/rhythm/gone', '#/path/9', '#/path/1/gone', '#/path/1/print', '#/path/1/print/0', '#/path/1/print/10000', '#/gone/repeats']) expect(parseRoute(hash)).toEqual({ page: 'home' })
})
test('every group has lessons', () => {
  for (const { id } of groups) expect(lessons.some((l) => l.group === id), id).toBe(true)
})
test('updates may reload the menus, but not a lesson or the settings', () => {
  const reloads = (hash: string) => canReload(parseRoute(hash))
  expect(['#/', '#/group/chords', '#/theory', '#/theory/alphabet', '#/progress/bass', '#/time', '#/path', '#/path/2', '#/path/2/print/5', '#/rhythm'].map(reloads)).toEqual([true, true, true, true, true, true, true, true, true, true])
  expect(['#/first-notes', '#/first-notes/repeats', '#/first-notes/scroll', '#/settings', '#/path/1/test', '#/path/1/first-notes', '#/rhythm/long', '#/pieces', '#/pieces/a/0-7'].map(reloads)).toEqual([false, false, false, false, false, false, false, false, false])
})

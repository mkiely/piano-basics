import { expect, test } from 'vitest'
import { groups, lessons } from '../src/music/lessons.ts'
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
  for (const topic of topics) expect(parseRoute(`#/theory/${topic.id}`)).toEqual({ page: 'theory', topic })
  expect(parseRoute('#/theory')).toEqual({ page: 'theory' })
  expect(parseRoute('#/time')).toEqual({ page: 'time' })
  expect(parseRoute('#/settings')).toEqual({ page: 'settings' })
})
test('unknown addresses open the home page', () => {
  for (const hash of ['', '#', '#/', '#/gone', '#/group', '#/group/gone', '#/theory/gone', '#/progress', '#/progress/gone', '#/gone/repeats']) expect(parseRoute(hash)).toEqual({ page: 'home' })
})
test('every group has lessons', () => {
  for (const { id } of groups) expect(lessons.some((l) => l.group === id), id).toBe(true)
})
test('updates may reload the menus, but not a lesson or the settings', () => {
  const reloads = (hash: string) => canReload(parseRoute(hash))
  expect(['#/', '#/group/chords', '#/theory', '#/theory/alphabet', '#/progress/bass', '#/time'].map(reloads)).toEqual([true, true, true, true, true, true])
  expect(['#/first-notes', '#/first-notes/repeats', '#/first-notes/scroll', '#/settings'].map(reloads)).toEqual([false, false, false, false])
})

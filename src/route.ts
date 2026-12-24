import { groups, lessons, type Group, type Lesson } from './music/lessons.ts'
import { levels, type Level } from './music/path.ts'
import { topics, type Topic } from './music/topics.ts'

/**
 * The part of the address after `#`. Lessons are `#/<lesson>`, with `#/<lesson>/repeats` for its
 * repeated mistakes, `#/<lesson>/scroll` to play it at a tempo and `#/progress/<lesson>` for its charts, and groups `#/group/<group>`. Theory is `#/theory/<topic>`,
 * `#/path` is the learning path, with `#/path/<level>`, `#/path/<level>/test`, and `#/path/<level>/<lesson>` for a lesson played as part of it,
 * and `#/time` is the practice timer and totals.
 */
export type Route =
  | { page: 'home' }
  | { page: 'settings' }
  | { page: 'time' }
  | { page: 'group'; group: Group }
  | { page: 'theory'; topic?: Topic }
  | { page: 'path'; level?: Level }
  | { page: 'test'; level: Level }
  | { page: 'progress'; lesson: Lesson }
  | { page: 'lesson'; lesson: Lesson; repeats?: true; scroll?: true; level?: Level }

/** Anything unknown, such as an old bookmark, is the home page. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#?\/?/, '')
  if (path === 'settings') return { page: 'settings' }
  if (path === 'time') return { page: 'time' }
  if (path === 'theory') return { page: 'theory' }
  if (path === 'path') return { page: 'path' }
  for (const level of levels) {
    if (path === `path/${level.id}`) return { page: 'path', level }
    if (path === `path/${level.id}/test`) return { page: 'test', level }
    const lesson = lessons.find((l) => path === `path/${level.id}/${l.id}`)
    if (lesson) return { page: 'lesson', lesson, level }
  }
  const topic = topics.find((t) => path === `theory/${t.id}`)
  if (topic) return { page: 'theory', topic }
  const group = groups.find((g) => path === `group/${g.id}`)
  if (group) return { page: 'group', group }
  const charted = lessons.find((l) => path === `progress/${l.id}`)
  if (charted) return { page: 'progress', lesson: charted }
  const repeats = lessons.find((l) => path === `${l.id}/repeats`)
  if (repeats) return { page: 'lesson', lesson: repeats, repeats: true }
  const scrolls = lessons.find((l) => path === `${l.id}/scroll`)
  if (scrolls) return { page: 'lesson', lesson: scrolls, scroll: true }
  const lesson = lessons.find((l) => l.id === path)
  return lesson ? { page: 'lesson', lesson } : { page: 'home' }
}

/** Pages that lose nothing when an update reloads the app. */
export const canReload = ({ page }: Route) => page === 'home' || page === 'time' || page === 'group' || page === 'theory' || page === 'path' || page === 'progress'

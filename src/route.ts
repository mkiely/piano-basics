import { groups, lessons, type Group, type Lesson } from './music/lessons.ts'
import { levels, type Level } from './music/path.ts'
import { rhythmKinds, type RhythmKind } from './music/tapping.ts'
import { topics, type Topic } from './music/topics.ts'
import { isSheet } from './music/worksheets.ts'

/**
 * The part of the address after `#`. Lessons are `#/<lesson>`, with `#/<lesson>/repeats` for its
 * repeated mistakes, `#/<lesson>/scroll` to play it at a tempo and `#/progress/<lesson>` for its charts, and groups `#/group/<group>`. Theory is `#/theory/<topic>`,
 * `#/path` is the learning path, with `#/path/<level>`, `#/path/<level>/test`, `#/path/<level>/print/<sheet>` for pages to print with that worksheet, and `#/path/<level>/<lesson>` for a lesson played as part of it,
 * `#/pieces` lists the music the player brought in, with `#/pieces/<id>` for each and `#/pieces/<id>/<from>-<to>` to play some of its bars, counted from 0, or `#/pieces/<id>/<from>-<to>/along` to play them without listening,
 * `#/rhythm` lists the rhythms to tap, with `#/rhythm/<kind>` for each, and `#/time` is the practice timer and totals.
 */
type Route =
  | { page: 'home' }
  | { page: 'settings' }
  | { page: 'time' }
  | { page: 'group'; group: Group }
  | { page: 'theory'; topic?: Topic }
  | { page: 'rhythm'; kind?: RhythmKind }
  | { page: 'pieces'; piece?: string; bars?: { from: number; to: number }; along?: true }
  | { page: 'path'; level?: Level }
  | { page: 'test'; level: Level }
  | { page: 'packet'; level: Level; sheet: number }
  | { page: 'progress'; lesson: Lesson }
  | { page: 'lesson'; lesson: Lesson; repeats?: true; scroll?: true; level?: Level }

/** Anything unknown, such as an old bookmark, is the home page. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#?\/?/, '')
  if (path === 'settings') return { page: 'settings' }
  if (path === 'time') return { page: 'time' }
  if (path === 'theory') return { page: 'theory' }
  // Whether there is such a piece takes a moment to find out, so its page says when there isn't.
  const [found, piece, from, to, along] = path.match(/^pieces(?:\/([a-z0-9]+)(?:\/(\d{1,5})-(\d{1,5})(\/along)?)?)?$/) ?? []
  if (found) return { page: 'pieces', ...(piece && { piece }), ...(from && Number(from) <= Number(to) && { bars: { from: Number(from), to: Number(to) }, ...(along && { along: true as const }) }) }
  if (path === 'rhythm') return { page: 'rhythm' }
  const kind = rhythmKinds.find((k) => path === `rhythm/${k.id}`)
  if (kind) return { page: 'rhythm', kind }
  if (path === 'path') return { page: 'path' }
  for (const level of levels) {
    if (path === `path/${level.id}`) return { page: 'path', level }
    if (path === `path/${level.id}/test`) return { page: 'test', level }
    const [, sheet] = path.match(new RegExp(`^path/${level.id}/print/([1-9]\\d*)$`)) ?? []
    if (sheet && isSheet(Number(sheet))) return { page: 'packet', level, sheet: Number(sheet) }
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
export const canReload = (route: Route) => reloads(route.page) || (route.page === 'rhythm' && !route.kind)
const reloads = (page: Route['page']) => page === 'home' || page === 'time' || page === 'group' || page === 'theory' || page === 'path' || page === 'packet' || page === 'progress'

import { groups, lessons, type Group, type Lesson } from './music/lessons.ts'

/** The part of the address after `#`. Lessons are `#/<lesson>` and groups `#/group/<group>`. */
export type Route =
  | { page: 'home' }
  | { page: 'settings' }
  | { page: 'group'; group: Group }
  | { page: 'lesson'; lesson: Lesson }

/** Anything unknown, such as an old bookmark, is the home page. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#?\/?/, '')
  if (path === 'settings') return { page: 'settings' }
  const group = groups.find((g) => path === `group/${g.id}`)
  if (group) return { page: 'group', group }
  const lesson = lessons.find((l) => l.id === path)
  return lesson ? { page: 'lesson', lesson } : { page: 'home' }
}

/** Pages that lose nothing when an update reloads the app. */
export const canReload = ({ page }: Route) => page === 'home' || page === 'group'

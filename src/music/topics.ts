/** Theory pages, for reading and printing. The ids are used in addresses, so keep them stable. */
export const topics = [
  { id: 'alphabet', name: 'Music alphabet', blurb: 'Forwards, backwards and in skips, from each letter' },
  { id: 'circle-of-fifths', name: 'Circle of fifths', blurb: 'Every key, its sharps or flats, and its neighbours' },
] as const
export type Topic = (typeof topics)[number]

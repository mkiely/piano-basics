/** Theory pages, for reading and printing. The ids are used in addresses, so keep them stable. */
export const topics = [
  { id: 'alphabet', name: 'Music alphabet', blurb: 'Forwards, backwards and in skips, from each letter' },
  { id: 'keyboard-map', name: 'Keyboard map', blurb: 'Find any note from the groups of two and three black keys' },
  { id: 'staff', name: 'The staff', blurb: 'Lines, spaces, middle C and the landmark notes to count from' },
  { id: 'circle-of-fifths', name: 'Circle of fifths', blurb: 'Every key, its sharps or flats, and its neighbours' },
  { id: 'note-values', name: 'Note values', blurb: 'How long notes and rests last, and how to count them' },
  { id: 'time-signatures', name: 'Time signatures', blurb: 'What the two numbers mean, and how each one feels' },
] as const
export type Topic = (typeof topics)[number]

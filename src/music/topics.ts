/** Theory pages, for reading and printing. The ids are used in addresses, so keep them stable. */
export const topics = [
  { id: 'posture', name: 'Posture and finger numbers', blurb: 'How to sit, how to hold your hands, and what 1 to 5 mean' },
  { id: 'alphabet', name: 'Music alphabet', blurb: 'Forwards, backwards and in skips, from each letter' },
  { id: 'keyboard-map', name: 'Keyboard map', blurb: 'Find any note from the groups of two and three black keys' },
  { id: 'staff', name: 'The staff', blurb: 'Lines, spaces, middle C and the landmark notes to count from' },
  { id: 'every-note', name: 'Every note on the staff', blurb: 'All the lines, spaces and notes between the staves, with their letters' },
  { id: 'note-values', name: 'Note values', blurb: 'How long notes and rests last, and how to count them' },
  { id: 'time-signatures', name: 'Time signatures', blurb: 'What the two numbers mean, and how each one feels' },
  { id: 'intervals', name: 'Intervals', blurb: 'The distance between two notes, on the staff and in half steps' },
  { id: 'half-steps', name: 'Half and whole steps', blurb: 'Sharps, flats and naturals, and why one key can have two names' },
  { id: 'key-signatures', name: 'Key signatures', blurb: 'Why keys have sharps or flats, and how to name the key, with examples to try' },
  { id: 'scales', name: 'Building scales', blurb: 'The pattern behind every major scale, step by step on the keys' },
  { id: 'chords', name: 'Building chords', blurb: 'Major, minor, sevenths and inversions' },
  { id: 'circle-of-fifths', name: 'Circle of fifths', blurb: 'Every key, its sharps or flats, and its neighbours' },
  { id: 'fingerings', name: 'Scale and chord fingerings', blurb: 'The usual fingers for each hand' },
  { id: 'minor-keys', name: 'Minor keys', blurb: 'Relative minors, and the natural and harmonic scales' },
  { id: 'symbols', name: 'Symbols and terms', blurb: 'Loud and soft, fast and slow, ties, slurs and repeats' },
  { id: 'roman-numerals', name: 'Roman numerals', blurb: 'The chords of a key by number, and how they lead home' },
  { id: 'review', name: 'Review', blurb: 'Check yourself on every level of the learning path' },
  { id: 'staff-paper', name: 'Staff paper', blurb: 'Empty staves to print and write on' },
] as const
export type Topic = (typeof topics)[number]

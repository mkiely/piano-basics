/** Signs and words on the theory page about symbols, and in its worksheet. */
export interface Term { /** Characters of the music font. */ glyph?: string; name: string; meaning: string }

export const LOUDNESS: Term[] = [
  { glyph: '\uE520\uE520', name: 'pianissimo', meaning: 'very soft' },
  { glyph: '\uE520', name: 'piano', meaning: 'soft' },
  { glyph: '\uE521\uE520', name: 'mezzo piano', meaning: 'fairly soft' },
  { glyph: '\uE521\uE522', name: 'mezzo forte', meaning: 'fairly loud' },
  { glyph: '\uE522', name: 'forte', meaning: 'loud' },
  { glyph: '\uE522\uE522', name: 'fortissimo', meaning: 'very loud' },
  { glyph: '\uE53E', name: 'crescendo', meaning: 'gradually louder' },
  { glyph: '\uE53F', name: 'diminuendo', meaning: 'gradually softer' },
]
/** From slow to fast. */
export const SPEED: Term[] = [
  { name: 'Largo', meaning: 'very slow and broad' },
  { name: 'Adagio', meaning: 'slow' },
  { name: 'Andante', meaning: 'at a walking pace' },
  { name: 'Moderato', meaning: 'at a medium speed' },
  { name: 'Allegro', meaning: 'fast and lively' },
  { name: 'Presto', meaning: 'very fast' },
  { name: 'ritardando (rit.)', meaning: 'gradually slower' },
  { name: 'a tempo', meaning: 'back to the earlier speed' },
]
export const SIGNS: Term[] = [
  { glyph: '\uE4A2', name: 'staccato', meaning: 'short and detached' },
  { glyph: '\uE4A4', name: 'tenuto', meaning: 'held for its full length' },
  { glyph: '\uE4A0', name: 'accent', meaning: 'played with more weight than the notes around it' },
  { glyph: '\uE4C0', name: 'fermata', meaning: 'held longer than written' },
  { glyph: '\uE040 \uE041', name: 'repeat signs', meaning: 'play what is between them again' },
  { glyph: '\uE650', name: 'pedal', meaning: 'press the right pedal' },
  { glyph: '\uE655', name: 'pedal up', meaning: 'let the right pedal go' },
]
export const WORDS: Term[] = [
  { name: 'legato', meaning: 'smooth and joined' },
  { name: 'dolce', meaning: 'sweetly' },
  { name: 'D.C. al Fine', meaning: 'go back to the beginning and stop at Fine' },
]

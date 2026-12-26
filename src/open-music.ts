/** Opens a file of sheet music the player chose. It is never sent anywhere. Its contents can't be trusted, so everything has a limit. */
import { readScore, type Score } from './music/musicxml.ts'
import { unzip } from './unzip.ts'

const MOST_BYTES = 10_000_000
/** Unpacked. A long piano score is about 5 MB. */
const MOST_TEXT = 40_000_000
const refuse = (message: string): Score => ({ ok: false, message: `${message} Nothing was added.` })
const HOW = 'Export it as MusicXML from a notation program, such as MuseScore.'

export async function openMusic(file: File): Promise<Score> {
  if (file.size > MOST_BYTES) return refuse('This file is too big.')
  let bytes: Uint8Array<ArrayBuffer>
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    return refuse("The file couldn't be opened.")
  }
  const begins = (text: string) => [...text].every((c, i) => bytes[i] === c.charCodeAt(0))
  if (begins('%PDF')) return refuse(`A PDF is a picture of the music, which the app can't read. ${HOW}`)
  if (begins('MThd')) return refuse(`This is a MIDI file, which doesn't say how the notes are written. ${HOW}`)
  if (begins('PK') && typeof DecompressionStream === 'undefined') return refuse('This browser is too old to open compressed music. Update it, or export the music as .musicxml.')
  try {
    const xml = parse(decode(begins('PK') ? await scoreIn(bytes) : bytes))
    if (!xml) return refuse(`This file isn't MusicXML, or it is damaged. ${HOW}`)
    const score = readScore(xml, file.name)
    return score.ok ? score : refuse(score.message)
  } catch {
    return refuse(`This file isn't MusicXML, or it is damaged. ${HOW}`)
  }
}

/** A compressed file says in `container.xml` which of its files is the score. */
async function scoreIn(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const files = unzip(bytes, MOST_TEXT)
  const container = await files.read('META-INF/container.xml')
  const path = container && parse(decode(container))?.getElementsByTagName('rootfile')[0]?.getAttribute('full-path')
  const score = await files.read(path || files.names.find((n) => /^[^/]+\.(musicxml|xml)$/i.test(n)) || '')
  if (!score) throw new Error('No score')
  return score
}

/** Some programs write UTF-16. */
function decode(bytes: Uint8Array): string {
  const [a, b] = bytes
  return new TextDecoder((a === 0xff && b === 0xfe) || (a === 0x3c && b === 0) ? 'utf-16le' : (a === 0xfe && b === 0xff) || (a === 0 && b === 0x3c) ? 'utf-16be' : 'utf-8').decode(bytes)
}

function parse(text: string): Element | null {
  const page = new DOMParser().parseFromString(text, 'application/xml')
  return page.getElementsByTagName('parsererror').length ? null : page.documentElement
}

import { expect, test } from 'vitest'
import { readScore } from '../src/music/musicxml.ts'
import type { Piece } from '../src/music/piece.ts'
import { noteXml as n, parse, scoreXml, TWO_STAVES } from './xml.ts'

const read = (xml: string) => readScore(parse(xml), 'file.musicxml')
function piece(...args: Parameters<typeof scoreXml>): Piece {
  const score = read(scoreXml(...args))
  if (!score.ok) throw new Error(score.message)
  return score.parts[0].piece
}
const names = (p: Piece) => p.steps.map((s) => s.notes.map((x) => x.name).join(' '))
const back = (by: number) => `<backup><duration>${by}</duration></backup>`

test('notes that start together become one step, across hands and voices', () => {
  const p = piece([n('E5', 2) + n('F5', 2) + back(4) + n('C3', 4, { staff: 2 }) + n('G3', 4, { staff: 2, chord: true })])
  expect(names(p)).toEqual(['C3 G3 E5', 'F5'])
  expect(p.steps[0].notes.map((x) => x.staff)).toEqual(['bass', 'bass', 'treble'])
  expect(p.steps[1].hold).toEqual(['C3', 'G3'])
  expect(p).toMatchObject({ title: 'Test piece', bars: 1, firstBar: 1, keys: [{ bar: 0, key: 'C' }] })
})
test('triplets line up with eighth notes when divisions change', () => {
  const p = piece([n('C5', 1) + n('D5', 1) + n('E5', 1) + back(3) + '<attributes><divisions>7</divisions></attributes>' + n('C4', 7) + n('D4', 7)],
    { attributes: `<divisions>3</divisions>${TWO_STAVES}` })
  expect(names(p)).toEqual(['C4 C5', 'D5', 'E5', 'D4'])
})
test('a tied note is struck once and held', () => {
  const tie = (type: string) => ({ after: `<tie type="${type}"/>` })
  const p = piece([n('C4', 4, tie('start')), n('C4', 4, tie('stop')) + back(4) + n('', 2) + n('E4', 2)])
  expect(p.steps).toEqual([{ bar: 0, notes: [{ name: 'C4', staff: 'treble' }] }, { bar: 1, notes: [{ name: 'E4', staff: 'treble' }], hold: ['C4'] }])
})
test('a tie with nothing before it is struck', () => {
  expect(names(piece([n('C4', 2) + n('D4', 2) + n('C4', 2, { after: '<tie type="stop"/>' })]))).toEqual(['C4', 'D4', 'C4'])
})
test('a clef change moves notes to the other staff from its own time, whichever voice comes first', () => {
  const clef = '<attributes><clef number="2"><sign>G</sign></clef></attributes>'
  const p = piece([n('C3', 2, { staff: 2 }) + clef + n('E4', 2, { staff: 2 }) + back(4) + n('D3', 2, { staff: 2 }) + n('G4', 2, { staff: 2 })])
  expect(p.steps.map((s) => s.notes.map((x) => x.staff))).toEqual([['bass', 'bass'], ['treble', 'treble']])
})
test('spelling, keys and fingers are kept', () => {
  const p = piece([n('Bb4', 2, { after: '<notations><technical><fingering>3</fingering></technical></notations>' }) + n('F##4', 2),
    '<attributes><key><fifths>-3</fifths><mode>minor</mode></key></attributes>' + n('Ab4', 4)], { attributes: `<divisions>2</divisions><key><fifths>4</fifths></key>${TWO_STAVES}` })
  expect(names(p)).toEqual(['Bb4', 'F##4', 'Ab4'])
  expect(p.steps[0].notes[0].finger).toBe(3)
  expect(p.keys).toEqual([{ bar: 0, key: 'E' }, { bar: 1, key: 'Cm' }])
})
test('counts what it leaves out, and keeps the time right', () => {
  const p = piece([
    n('D4', 0, { extra: '<grace/>' }) + n('C4', 2) + n('E4', 2, { extra: '<cue/>' }) + n('G4', 2, { after: '<notations><ornaments><trill-mark/></ornaments></notations>' })
    + back(6) + n('C3', 4, { staff: 2 }) + n('D3', 2, { staff: 2 }) + '<barline><repeat direction="backward"/></barline>'])
  expect(names(p)).toEqual(['C3 C4', 'D3 G4'])
  expect(p.found).toEqual({ grace: 1, small: 1, ornaments: 1, repeats: 1 })
})
test('a grace note before a chord does not shift it', () => {
  expect(names(piece([n('C4', 2) + n('B4', 0, { extra: '<grace/>' }) + n('E4', 2) + n('G4', 2, { chord: true })]))).toEqual(['C4', 'E4 G4'])
})
test('a pickup bar is bar 0', () => {
  expect(piece([n('C4', 1), n('D4', 4)], { first: 'number="0" implicit="yes"' }).firstBar).toBe(0)
})
test('quarter tones become the nearest key', () => {
  const p = piece([n('C4', 4).replace('</step>', '</step><alter>0.5</alter>')])
  expect(names(p)).toEqual(['C#4'])
  expect(p.found.spelling).toBe(1)
})
test('offers every part that has notes, also when written measure by measure', () => {
  const part = (id: string, notes: string) => `<part id="${id}">${notes}</part>`
  const xml = `<score-timewise><part-list><score-part id="A"><part-name>Flute</part-name></score-part><score-part id="B"><part-name>Piano</part-name></score-part><score-part id="C"><part-name>Silent</part-name></score-part></part-list>
    <measure number="1">${part('A', n('C5', 1))}${part('B', n('C4', 1))}${part('C', n('', 1))}</measure><measure number="2">${part('A', n('D5', 1))}${part('B', n('D4', 1))}${part('C', n('', 1))}</measure></score-timewise>`
  const score = read(xml)
  expect(score.ok && score.parts.map((p) => [p.name, names(p.piece)])).toEqual([['Flute', ['C5', 'D5']], ['Piano', ['C4', 'D4']]])
  expect(score.ok && score.parts[0].piece.title).toBe('file')
})
test('refuses other files and empty scores', () => {
  expect(read('<html></html>')).toMatchObject({ ok: false })
  expect(read(scoreXml([n('', 4)]))).toMatchObject({ ok: false })
})
test('nonsense in a file does no harm', () => {
  const p = piece([back(99) + n('C4', NaN) + '<note><pitch><step>H</step><octave>4</octave></pitch></note><note/>' + n('D4', 2)])
  expect(names(p).join(' ')).toContain('D4')
  expect(p.found.unpitched).toBe(2)
})

test('a name too long to keep whole ends with a sign that it was cut', () => {
  const titleOf = (title: string) => {
    const score = readScore(parse(scoreXml([n('C4', 2)], { title })))
    return score.ok && score.parts[0].piece.title
  }
  expect(titleOf('a'.repeat(80))).toBe('a'.repeat(80))
  expect(titleOf('a'.repeat(81))).toBe(`${'a'.repeat(79)}…`)
  expect(titleOf(`${'a'.repeat(78)} and more`)).toBe(`${'a'.repeat(78)}…`)
  const part = readScore(parse(scoreXml([n('C4', 2)]).replace('>Piano<', `>${'b'.repeat(61)}<`)))
  expect(part.ok && part.parts[0].name).toBe(`${'b'.repeat(59)}…`)
})

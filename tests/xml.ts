import type { Xml } from '../src/music/musicxml.ts'

/** Enough of an XML parser for test files, because Node has none. The app uses the browser's. */
export function parse(text: string): Xml {
  const make = (tagName: string, attributes = '') => {
    const values = new Map([...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]))
    const children: Xml[] = []
    const texts: string[] = []
    return { tagName, children, texts, getAttribute: (n: string) => values.get(n) ?? null, get textContent(): string { return texts.join('') + children.map((c) => c.textContent).join('') } }
  }
  const top = make('')
  const open = [top]
  for (const [, close, tag, attributes, empty, words] of text.replace(/<[?!][^>]*>/g, '').matchAll(/<(\/?)([\w-]+)([^>]*?)(\/?)>|([^<]+)/g)) {
    if (words) open.at(-1)!.texts.push(words)
    else if (close) open.pop()
    else {
      const element = make(tag, attributes)
      open.at(-1)!.children.push(element)
      if (!empty) open.push(element)
    }
  }
  return top.children[0]
}

/** A `<note>`. The pitch is like "F#4", or "" for a rest. `extra` goes in before the duration. */
export function noteXml(pitch: string, duration: number, { staff = 1, chord = false, extra = '', after = '' } = {}) {
  const [, step, sign, octave] = /^([A-G])([#b]*)(\d)$/.exec(pitch) ?? []
  const alter = sign ? `<alter>${sign[0] === '#' ? sign.length : -sign.length}</alter>` : ''
  return `<note>${extra}${chord ? '<chord/>' : ''}${step ? `<pitch><step>${step}</step>${alter}<octave>${octave}</octave></pitch>` : '<rest/>'}<duration>${duration}</duration><staff>${staff}</staff>${after}</note>`
}
export const TWO_STAVES = '<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>'
export const scoreXml = (measures: string[], { attributes = `<divisions>2</divisions><key><fifths>0</fifths></key>${TWO_STAVES}`, title = 'Test piece', first = 'number="1"' } = {}) =>
  `<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "x" "y"><score-partwise version="4.0"><work><work-title>${title}</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures
    .map((m, i) => `<measure ${i ? `number="${i + 1}"` : first}>${i ? '' : `<attributes>${attributes}</attributes>`}${m}</measure>`).join('')}</part></score-partwise>`

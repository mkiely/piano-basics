import { chordsIn, INTERVALS, ORDER, relative, shortKey, spell } from '../music/harmony.ts'
import { keyNames } from '../music/keys.ts'
import { keyTitle, signatureTitle, type KeyName } from '../music/signatures.ts'
import { chord, isBlack, note, pitchName, scale, type ScaleKind } from '../music/theory.ts'
import { KeyDiagram } from './KeyDiagram.tsx'
import { ChordKeys, CountKeys, NoteKeys, ScaleKeys } from './KeyPictures.tsx'
import { Labelled, Music } from './Music.tsx'

const midi = (name: string) => note(name).midi

// ---- Intervals

export const IntervalRow = () => (
  <Labelled clef="treble" width={400} items={['D4 2nd', 'E4 3rd', 'F4 4th', 'G4 5th', 'A4 6th', 'B4 7th', 'C5 octave'].map((t) => { const [top, name] = t.split(' '); return [`C4 ${top}`, name] })} />
)
export const Intervals = () => (
  <>
    <section>
      <p>An interval is the distance between two notes. Its number counts the letters from one to the other, including both ends. C up to E is C&nbsp;D&nbsp;E, so it is a 3rd.</p>
      <IntervalRow />
      <ul>
        <li><strong>Odd numbers</strong> (3rd, 5th, 7th) go from a line to a line, or from a space to a space.</li>
        <li><strong>Even numbers</strong> (2nd, 4th, 6th, octave) go from a line to a space, or from a space to a line.</li>
        <li><strong>Learn the look</strong> of a 3rd (the next line or space) and a 5th (miss one out). Then the others are one step more or less.</li>
      </ul>
    </section>
    <section className="sheet-each">
      <h2>Counting half steps</h2>
      <p>Two intervals with the same number can differ by a half step. The words major, minor and perfect say which one it is. Count every key, black and white, but not the one you start on:</p>
      <div className="two-up">
        <figure><figcaption>Minor 3rd: C to E♭ is 3 half steps</figcaption><CountKeys from="C4" to="Eb4" /></figure>
        <figure><figcaption>Major 3rd: C to E is 4 half steps</figcaption><CountKeys from="C4" to="E4" /></figure>
        <figure><figcaption>Perfect 4th: C to F is 5 half steps</figcaption><CountKeys from="C4" to="F4" /></figure>
        <figure><figcaption>Perfect 5th: C to G is 7 half steps</figcaption><CountKeys from="C4" to="G4" /></figure>
      </div>
      <table className="facts">
        <thead><tr><th>Interval</th><th>Half steps</th><th>Up from C</th></tr></thead>
        <tbody>{INTERVALS.map((i) => <tr key={i.name}><th>{i.name}</th><td>{i.halfSteps}</td><td>{pitchName(i.to)}</td></tr>)}</tbody>
      </table>
      <p>A tritone is a 4th made a half step wider or a 5th made a half step narrower. It sounds tense, and wants to move on.</p>
    </section>
  </>
)

// ---- Half and whole steps

export const HalfSteps = () => (
  <>
    <section>
      <p><strong>A half step</strong> is from one key to the very next, black or white. <strong>A whole step</strong> is two half steps, so it misses out one key.</p>
      <KeyDiagram from={midi('C4')} to={midi('B4')} label={(m) => (isBlack(m) ? [] : keyNames(m))} above={[{ from: midi('C4'), to: midi('D4'), text: 'Whole step' }, { from: midi('E4'), to: midi('F4'), text: 'Half step' }]}
        description="Keys from C up to B. A bracket joins C and D, a whole step, and another joins E and F, a half step." />
      <ul>
        <li><strong>Most neighbouring white keys</strong> have a black key between them, so they are a whole step apart.</li>
        <li><strong>E to F and B to C</strong> have none, so they are only a half step apart. These are the two to remember.</li>
      </ul>
    </section>
    <section>
      <h2>Sharps, flats and naturals</h2>
      <ul>
        <li><strong>A sharp (♯)</strong> raises a note by a half step.</li>
        <li><strong>A flat (♭)</strong> lowers a note by a half step.</li>
        <li><strong>A natural (♮)</strong> cancels a sharp or flat, so you play the white key.</li>
      </ul>
      <div className="keys-row">
        <figure><figcaption>F♯ is the next key up from F</figcaption><NoteKeys notes="F4 F#4" from="C4" to="B4" hops={['up']} /></figure>
        <figure><figcaption>B♭ is the next key down from B</figcaption><NoteKeys notes="B4 Bb4" from="C4" to="B4" hops={['down']} /></figure>
      </div>
      <p>Written beside a note, they are called accidentals. They last until the end of the bar, on that line or space only.</p>
      <Music clef="treble" width={260} labels steps={[{ notes: [note('F4')], label: 'F' }, { notes: [note('F#4')], label: 'F♯' }, { notes: [note('F4')], label: 'F' }, { notes: [note('B4')], label: 'B' }, { notes: [note('Bb4')], label: 'B♭' }]}
        label="The treble staff, left to right: F, F sharp, F natural, B, B flat" />
    </section>
    <section>
      <h2>Why one key has two names</h2>
      <p>The key between F and G is a half step above F and a half step below G, so it is both F♯ and G♭. They sound the same on a piano.</p>
      <p>The music picks the name so that each letter of a scale is used once. G major goes E, F♯, G: calling it G♭ would use G twice and F never.</p>
      <p>White keys can have two names too. E♯ is the same key as F, and C♭ is the same key as B.</p>
    </section>
  </>
)

// ---- Key signatures and scales. Their pages are in TheoryKeys.tsx.

export const SignatureTable = ({ keys }: { keys: KeyName[] }) => (
  <table className="facts">
    <thead><tr><th>Signature</th><th>Major</th><th>Minor</th></tr></thead>
    <tbody>{keys.map((k) => <tr key={k}><th>{signatureTitle(k)}</th><td>{shortKey(k)}</td><td>{shortKey(relative(k)).replace(' minor', '')}</td></tr>)}</tbody>
  </table>
)
export const SignatureOrder = () => (
  <div className="two-up">
    {(['sharps', 'flats'] as const).map((kind) => (
      <figure key={kind}>
        <figcaption>The order of {kind}: <strong>{[...ORDER[kind]].join(' ')}</strong></figcaption>
        {(['treble', 'bass'] as const).map((clef) =>
          <Music key={clef} clef={clef} music={kind === 'sharps' ? 'C#' : 'Cb'} steps={[{ notes: [] }]} width={180} label={`All seven ${kind} on the ${clef} staff`} />)}
      </figure>
    ))}
  </div>
)
/** A scale with the size of each step between its notes. */
export function Pattern({ tonic, kind = 'major' }: { tonic: string; kind?: ScaleKind }) {
  const notes = scale(note(`${tonic}4`), kind)
  return (
    <ol className="pattern">
      {notes.map((n, i) => (
        <li key={i}>{i > 0 && <small>{['', 'half', 'whole', '1½'][n.midi - notes[i - 1].midi]}</small>}<b>{pitchName(n)}</b><small>{i + 1}</small></li>
      ))}
    </ol>
  )
}

// ---- Chords

export const Triads = () => <Labelled clef="treble" width={330} items={[['C4 E4 G4', 'C'], ['C4 Eb4 G4', 'Cm'], ['C4 Eb4 Gb4', 'Cdim'], ['C4 E4 G4 Bb4', 'C7']]} />
export const InversionRow = () => <Labelled clef="treble" width={330} items={[['C4 E4 G4', 'C (root)'], ['E4 G4 C5', 'C/E (1st)'], ['G4 C5 E5', 'C/G (2nd)']]} />
export const Chords = () => (
  <>
    <section>
      <p>A triad is three notes, each a 3rd above the last. Start on any letter, then miss one out each time: C&nbsp;E&nbsp;G. The note it is built on is the root, and it names the chord.</p>
      <Triads />
      <p>On the keys, the gaps between the notes decide which kind of chord it is:</p>
      <div className="two-up">
        <figure><figcaption>C major: 4, then 3</figcaption><ChordKeys quality="major" /></figure>
        <figure><figcaption>C minor: 3, then 4</figcaption><ChordKeys quality="minor" /></figure>
        <figure><figcaption>C diminished: 3, then 3</figcaption><ChordKeys quality="dim" /></figure>
        <figure><figcaption>C7: a major chord, then 3 more</figcaption><ChordKeys quality="dom7" /></figure>
      </div>
      <table className="facts">
        <thead><tr><th>Chord</th><th>Half steps from the root</th><th>On C</th></tr></thead>
        <tbody>
          {([['Major', 'major', '4 and 7'], ['Minor', 'minor', '3 and 7'], ['Diminished', 'dim', '3 and 6'], ['Dominant seventh', 'dom7', '4, 7 and 10']] as const).map(([name, quality, steps]) =>
            <tr key={name}><th>{name}</th><td>{steps}</td><td>{spell(chord(note('C4'), quality).notes)}</td></tr>)}
        </tbody>
      </table>
      <p>Only the middle note separates major from minor. Lower it by a half step and a bright major chord turns into a darker minor one.</p>
    </section>
    <section className="sheet-each">
      <h2>Inversions</h2>
      <p>The same three notes in another order are still the same chord. The lowest note decides which shape it is.</p>
      <InversionRow />
      <p>To go to the next shape, move the lowest note up an octave and keep the other two:</p>
      <div className="keys-row">
        <figure><figcaption>Root position</figcaption><NoteKeys notes="C4 E4 G4" from="C4" to="E5" /></figure>
        <figure><figcaption>1st inversion: C moves up</figcaption><NoteKeys notes="E4 G4 C5" from="C4" to="E5" /></figure>
        <figure><figcaption>2nd inversion: E moves up</figcaption><NoteKeys notes="G4 C5 E5" from="C4" to="E5" /></figure>
      </div>
      <ul>
        <li><strong>Root position:</strong> the root is lowest. The notes are all on lines, or all in spaces.</li>
        <li><strong>1st inversion:</strong> the 3rd is lowest, and the gap is at the top.</li>
        <li><strong>2nd inversion:</strong> the 5th is lowest, and the gap is at the bottom.</li>
      </ul>
      <p>To find the root of an inversion, look for the gap: the root is the note just above it. C/E means a C chord with E lowest. Inversions let the hand move less between chords.</p>
    </section>
  </>
)

// ---- Minor keys

const MINORS: KeyName[] = ['Am', 'Em', 'Bm', 'F#m', 'Dm', 'Gm', 'Cm']
export const MinorTable = () => (
  <table className="facts">
    <thead><tr><th>Minor key</th><th>Relative major</th><th>Signature</th><th>Raised 7th</th></tr></thead>
    <tbody>{MINORS.map((k) => <tr key={k}><th>{keyTitle(k)}</th><td>{shortKey(relative(k))}</td><td>{signatureTitle(k)}</td><td>{pitchName(scale(note(`${k.slice(0, -1)}4`), 'harmonicMinor')[6])}</td></tr>)}</tbody>
  </table>
)
export const MinorKeys = () => (
  <>
    <section>
      <p>Each major key shares its signature with a minor key, its relative minor. It starts three half steps lower, on note 6 of the major scale. From C, count down B, B♭, A: A minor.</p>
      <CountKeys from="C5" to="A4" low="F4" high="E5" />
      <MinorTable />
    </section>
    <section className="sheet-each">
      <h2>Natural minor</h2>
      <p>It uses only the notes of the signature. Its pattern is whole, half, whole, whole, half, whole, whole.</p>
      <ScaleKeys notes={scale(note('A3'), 'naturalMinor')} minor />
    </section>
    <section>
      <h2>Harmonic minor</h2>
      <p>The same, with note 7 raised by a half step, so that it leans up to the key note. That leaves a wide gap of three half steps between notes 6 and 7.</p>
      <ScaleKeys notes={scale(note('A3'), 'harmonicMinor')} minor />
      <p>The raised note isn't in the signature, so it always has an accidental beside it. Seeing the same one again and again is a sign of a minor key.</p>
    </section>
    <section className="sheet-each">
      <h2>Same start, other sound</h2>
      <p>C major and C minor begin on the same note but have different signatures. They are called parallel keys. In both, notes 1, 2, 4 and 5 are the same. In minor, note 3 is a half step lower, which makes the difference you hear. Natural minor lowers notes 6 and 7 too.</p>
      <h3>C major</h3>
      <ScaleKeys notes={scale(note('C4'), 'major')} />
      <h3>C natural minor</h3>
      <ScaleKeys notes={scale(note('C4'), 'naturalMinor')} minor />
    </section>
  </>
)

// ---- Roman numerals

const NUMERAL_KEYS: KeyName[] = ['C', 'G', 'D', 'F', 'Bb']
export const NumeralTable = () => (
  <table className="facts">
    <thead><tr><th>Key</th>{chordsIn('C').map((c) => <th key={c.numeral}>{c.numeral}</th>)}</tr></thead>
    <tbody>{NUMERAL_KEYS.map((k) => <tr key={k}><th>{shortKey(k)}</th>{chordsIn(k).map((c) => <td key={c.numeral}>{c.label}</td>)}</tr>)}</tbody>
  </table>
)
export const HomeChords = () => (
  <div className="two-up">
    <figure><figcaption>Right hand, in C</figcaption><Labelled clef="treble" width={250} items={[['C4 E4 G4', 'I'], ['C4 F4 A4', 'IV'], ['B3 F4 G4', 'V7'], ['C4 E4 G4', 'I']]} /></figure>
    <figure><figcaption>Left hand, in C</figcaption><Labelled clef="bass" width={250} items={[['C3 E3 G3', 'I'], ['C3 F3 A3', 'IV'], ['B2 F3 G3', 'V7'], ['C3 E3 G3', 'I']]} /></figure>
  </div>
)
export const RomanNumerals = () => (
  <>
    <section>
      <p>Build a triad on each note of a scale, using only the notes of that key, and number them from 1 to 7. Capitals are major chords, small letters are minor, and ° is diminished.</p>
      <NumeralTable />
      <p>In every major key, I, IV and V are major and ii, iii and vi are minor. So a tune's chords can be moved to another key by keeping the numerals.</p>
    </section>
    <section>
      <h2>Away and home</h2>
      <ul>
        <li><strong>I is home.</strong> Most pieces begin and end there.</li>
        <li><strong>IV moves away</strong> gently. It shares the key note with I.</li>
        <li><strong>V pulls back home</strong>, because it has note 7 of the scale, just below the key note. V7 adds one more note and pulls harder.</li>
      </ul>
      <HomeChords />
      <div className="keys-row">
        <figure><figcaption>I: C major</figcaption><NoteKeys notes="C4 E4 G4" from="B3" to="A4" /></figure>
        <figure><figcaption>IV: F major</figcaption><NoteKeys notes="C4 F4 A4" from="B3" to="A4" /></figure>
        <figure><figcaption>V7: G7</figcaption><NoteKeys notes="B3 F4 G4" from="B3" to="A4" /></figure>
      </div>
      <p>In these shapes, each note stays where it is or moves by a step, so the hand hardly travels. V7 is often played without its 5th, as here: G&nbsp;B&nbsp;F without the D.</p>
    </section>
    <section>
      <h2>Sequences to try</h2>
      <p>I IV V7 I, then I vi IV V, then I V vi IV. Play them in C, then in G and F with the table above.</p>
    </section>
    <section>
      <h2>In a minor key</h2>
      <p>The home chord is i, with a small letter. V is usually still major, because of the raised 7th. In A minor, the three main chords are Am, Dm and E.</p>
    </section>
  </>
)

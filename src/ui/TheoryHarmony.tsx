import { chordsIn, FLAT_KEYS, INTERVALS, ORDER, relative, SHARP_KEYS, shortKey, spell } from '../music/harmony.ts'
import { keyNames } from '../music/keys.ts'
import { keyTitle, signatureTitle, type KeyName } from '../music/signatures.ts'
import { chord, isBlack, note, pitchName, scale, type ScaleKind } from '../music/theory.ts'
import { KeyDiagram } from './KeyDiagram.tsx'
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
    <section>
      <h2>Counting half steps</h2>
      <p>Two intervals with the same number can differ by a half step. The words major, minor and perfect say which one it is.</p>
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

// ---- Key signatures

const SignatureTable = ({ keys }: { keys: KeyName[] }) => (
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
export const KeySignatures = () => (
  <>
    <section>
      <p>The sharps or flats just after the clef are the key signature. They change every note with those letters, high or low, for the whole piece.</p>
      <SignatureOrder />
      <p>They are always added in the same order, and one order is the other backwards.</p>
    </section>
    <section>
      <h2>Name the major key</h2>
      <ul>
        <li><strong>Sharps:</strong> go up a half step from the last sharp. If the last one is C♯, the key is D.</li>
        <li><strong>Flats:</strong> the key is the last flat but one. With B♭, E♭ and A♭, the key is E♭.</li>
        <li><strong>Two to remember:</strong> one flat is F, and no sharps or flats is C.</li>
      </ul>
      <p>Each signature also belongs to a minor key. If the music begins and ends on that note, and its chord sounds like home, it is in the minor.</p>
      <div className="two-up"><SignatureTable keys={SHARP_KEYS} /><SignatureTable keys={FLAT_KEYS} /></div>
    </section>
  </>
)

// ---- Scales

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
export const Scales = () => (
  <>
    <section>
      <p>A scale goes up by step and uses each letter once before it gets back to where it began. Every major scale has the same pattern of steps:</p>
      <p className="big-line">whole, whole, half, whole, whole, whole, half</p>
      <Pattern tonic="C" />
      <p>From C, that pattern falls on the white keys. From any other note it needs black keys, and that is what key signatures are for.</p>
    </section>
    <section>
      <h2>Build your own</h2>
      <ol>
        <li><strong>Write eight letters in order</strong> from the starting note. For D: D&nbsp;E&nbsp;F&nbsp;G&nbsp;A&nbsp;B&nbsp;C&nbsp;D.</li>
        <li><strong>Check each step</strong> against the pattern. E to F is a half step, but it should be whole.</li>
        <li><strong>Raise or lower the second note</strong> to fix it: F becomes F♯. Never change the letter.</li>
      </ol>
      <Pattern tonic="D" />
      <Pattern tonic="G" />
      <Pattern tonic="F" />
      <Pattern tonic="Bb" />
    </section>
    <section>
      <h2>The notes have jobs</h2>
      <p>Note 1 is the key note, or tonic: it sounds like home. Note 5 is the dominant, the strongest after it. Note 7 is a half step below home and leans up towards it.</p>
    </section>
  </>
)

// ---- Chords

export const Triads = () => <Labelled clef="treble" width={330} items={[['C4 E4 G4', 'C'], ['C4 Eb4 G4', 'Cm'], ['C4 Eb4 Gb4', 'Cdim'], ['C4 E4 G4 Bb4', 'C7']]} />
export const InversionRow = () => <Labelled clef="treble" width={330} items={[['C4 E4 G4', 'C (root)'], ['E4 G4 C5', 'C/E (1st)'], ['G4 C5 E5', 'C/G (2nd)']]} />
export const Chords = () => (
  <>
    <section>
      <p>A triad is three notes, each a 3rd above the last. Start on any letter, then miss one out each time: C&nbsp;E&nbsp;G. The note it is built on is the root, and it names the chord.</p>
      <Triads />
      <table className="facts">
        <thead><tr><th>Chord</th><th>Half steps from the root</th><th>On C</th></tr></thead>
        <tbody>
          {([['Major', 'major', '4 and 7'], ['Minor', 'minor', '3 and 7'], ['Diminished', 'dim', '3 and 6'], ['Dominant seventh', 'dom7', '4, 7 and 10']] as const).map(([name, quality, steps]) =>
            <tr key={name}><th>{name}</th><td>{steps}</td><td>{spell(chord(note('C4'), quality).notes)}</td></tr>)}
        </tbody>
      </table>
      <p>Only the middle note separates major from minor. Lower it by a half step and a bright major chord turns into a darker minor one.</p>
    </section>
    <section>
      <h2>Inversions</h2>
      <p>The same three notes in another order are still the same chord. The lowest note decides which shape it is.</p>
      <InversionRow />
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
      <p>Each major key shares its signature with a minor key, its relative minor. It starts three half steps lower, on note 6 of the major scale. From C, count down C, B, B♭, A: A minor.</p>
      <MinorTable />
    </section>
    <section>
      <h2>Natural minor</h2>
      <p>It uses only the notes of the signature. Its pattern is whole, half, whole, whole, half, whole, whole.</p>
      <Pattern tonic="A" kind="naturalMinor" />
    </section>
    <section>
      <h2>Harmonic minor</h2>
      <p>The same, with note 7 raised by a half step, so that it leans up to the key note. That leaves a wide gap of three half steps between notes 6 and 7.</p>
      <Pattern tonic="A" kind="harmonicMinor" />
      <p>The raised note isn't in the signature, so it always has an accidental beside it. Seeing the same one again and again is a sign of a minor key.</p>
    </section>
    <section>
      <h2>Same start, other sound</h2>
      <p>C major and C minor begin on the same note but have different signatures. They are called parallel keys. In both, notes 1, 2, 4 and 5 are the same. In minor, note 3 is a half step lower, which makes the difference you hear.</p>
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

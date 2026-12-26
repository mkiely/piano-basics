import type { ReactNode } from 'react'
import { namingSteps, plainLetters, SCALE_TRIES, scaleFixes } from '../music/building.ts'
import { FLAT_KEYS, SHARP_KEYS, spell } from '../music/harmony.ts'
import type { Clef } from '../music/lessons.ts'
import { keyTitle, signatureTitle, type KeyName } from '../music/signatures.ts'
import { note, pitchName, scale, type Note } from '../music/theory.ts'
import { KeyDiagram } from './KeyDiagram.tsx'
import { around, ScaleKeys, spoken } from './KeyPictures.tsx'
import { Music } from './Music.tsx'
import { SignatureOrder, SignatureTable } from './TheoryHarmony.tsx'

const major = (tonic: string) => scale(note(`${tonic}4`), 'major')
const plain = (tonic: string) => plainLetters(note(`${tonic}4`))

interface Try { ask: ReactNode; picture?: ReactNode; answer: string; why: string[]; shown?: ReactNode }
/** Questions whose answers open one at a time on the screen, and print on a sheet of their own. */
const TryIt = ({ how, tries, more }: { how: string; tries: Try[]; more: string }) => (
  <>
    <section className="sheet-each">
      <h2>Try it yourself</h2>
      <p>{how}</p>
      <ol className="tries">
        {tries.map((t, i) => (
          <li key={i}>
            {t.ask}
            {t.picture}
            <details className="screen-only">
              <summary>Show the answer</summary>
              <p><strong>{t.answer}</strong></p>
              {t.why.map((line) => <p key={line}>{line}</p>)}
              {t.shown}
            </details>
          </li>
        ))}
      </ol>
      <p>{more}</p>
    </section>
    <section className="sheet-each print-only">
      <h2>Answers</h2>
      <ol>{tries.map((t, i) => <li key={i}><strong>{t.answer}.</strong> {t.why.join(' ')}</li>)}</ol>
    </section>
  </>
)

// ---- Key signatures

const Signature = ({ of, clef = 'treble' }: { of: KeyName; clef?: Clef }) => (
  <Music clef={clef} music={of} steps={[{ notes: [] }]} width={150} label={`The ${clef} staff with ${signatureTitle(of)}`} />
)
const Steps = ({ of }: { of: KeyName }) => <ol>{namingSteps(of).map((line) => <li key={line}>{line}</li>)}</ol>
const Tune = ({ notes, label }: { notes: string; label: string }) => (
  <Music clef="treble" music="G" labels width={300} steps={notes.split(' ').map(note).map((n) => ({ notes: [n], label: pitchName(n) }))} label={label} />
)

const nameIt = (key: KeyName, clef: Clef): Try => ({
  ask: 'Which major key is this?', picture: <Signature of={key} clef={clef} />, answer: keyTitle(key), why: namingSteps(key),
})
const KEY_TRIES: Try[] = [
  nameIt('D', 'treble'),
  nameIt('Bb', 'bass'),
  nameIt('E', 'bass'),
  nameIt('Ab', 'treble'),
  {
    ask: 'One sharp. The tune starts and ends on E, and D♯ keeps appearing. Which key?', answer: 'E minor',
    why: ['One sharp is G major or E minor.', 'Home is E, and D♯ is a half step below it, leaning up towards home. So it is E minor.'],
  },
  {
    ask: 'One flat. The tune ends on F, over an F major chord. Which key?', answer: 'F major',
    why: ['One flat is F major or D minor.', 'It comes to rest on F, not D. So it is F major.'],
  },
]

export const KeySignatures = () => (
  <>
    <section>
      <p>The sharps or flats just after the clef are the key signature. They change every note with those letters, high or low, for the whole piece. With F♯ in the signature, every F you see is played as F♯.</p>
      <SignatureOrder />
      <p>They are always added in the same order, and one order is the other backwards. So two sharps are always F♯ and C♯, never any other two.</p>
    </section>
    <section>
      <h2>Why keys need them</h2>
      <p>The key of a piece is the note that sounds like home, with the scale built on it. Every major scale climbs by the same steps: whole, whole, half, whole, whole, whole, half. That pattern is what makes it sound major. From C, it fits the white keys:</p>
      <ScaleKeys notes={major('C')} />
      <p>Now start on G and use only white keys. The last two steps come out wrong, so the F doesn't lead home to G:</p>
      <ScaleKeys notes={plain('G')} />
      <p>Raise F to F♯ and both steps are right. So music in G needs F♯ all the time. Writing it once at the start saves writing it beside every F.</p>
    </section>
    <section className="sheet-each">
      <h2>Find the major key: sharps</h2>
      <p><strong>The rule:</strong> go up a half step from the last sharp, the one furthest right.</p>
      <p><strong>Why it works:</strong> look at G again. The new sharp, F♯, is note 7 of the scale, and note 7 is always a half step below home. The same happens each time a sharp is added: the newest one is note 7 of the new key. So home is the very next key up.</p>
      <h3>Example: three sharps</h3>
      <Signature of="A" />
      <Steps of="A" />
      <p>Check it on the keys. G♯ is note 7, and the last half step lands on A:</p>
      <ScaleKeys notes={major('A')} />
    </section>
    <section className="sheet-each">
      <h2>Find the major key: flats</h2>
      <p><strong>The rule:</strong> the key is the last flat but one. One flat has no last but one, so remember that it is F.</p>
      <p><strong>Why it works:</strong> start on F with only white keys, and the step from A up to B is too wide. So note 4 comes down to B♭. The newest flat is always note 4 like this. To add another flat, the next key starts four notes up, on that same B♭. So each flat names the next key, and the last flat but one names the key you are in.</p>
      <h3>Example: three flats</h3>
      <Signature of="Eb" />
      <Steps of="Eb" />
      <p>Check it on the keys. The last flat, A♭, is note 4. Count down four notes from it, A♭&nbsp;G&nbsp;F&nbsp;E♭, and you are home:</p>
      <ScaleKeys notes={major('Eb')} />
    </section>
    <section className="sheet-each">
      <h2>Major or minor?</h2>
      <p>Each signature belongs to two keys: a major key, and a minor key that starts three half steps lower. They use the same notes, so the signature can't tell you which it is. The music can:</p>
      <ul>
        <li><strong>Look at the last note</strong> in the bass, or of the tune. Most pieces end at home.</li>
        <li><strong>Look at the first and last chords.</strong> They are often the home chord.</li>
        <li><strong>Look for the same accidental again and again.</strong> Minor keys often raise the note just below home by a half step.</li>
      </ul>
      <h3>Example: one sharp</h3>
      <p>By the rule, one sharp is G major. Three half steps down from G is E, so it could also be E minor. This tune starts and ends on G, so it is in G major:</p>
      <Tune notes="G4 B4 D5 B4 A4 F#4 G4" label="A tune with one sharp: G, B, D, B, A, F sharp, G" />
      <p>This one has the same signature, but it starts and ends on E. The D♯ just before the end leans up to E. It is in E minor:</p>
      <Tune notes="E4 G4 B4 A4 F#4 D#4 E4" label="A tune with one sharp: E, G, B, A, F sharp, D sharp, E" />
      <h3>Every key</h3>
      <div className="two-up"><SignatureTable keys={SHARP_KEYS} /><SignatureTable keys={FLAT_KEYS} /></div>
    </section>
    <TryIt how="Say your answer and how you know before you look." tries={KEY_TRIES} more="The worksheet for level 4 has more, with new questions each time." />
  </>
)

// ---- Scales

const buildIt = (tonic: Note): Try => {
  const notes = scale(tonic, 'major')
  return {
    ask: <strong>{pitchName(tonic)} major</strong>,
    picture: <KeyDiagram {...around(notes)} lit={[tonic.midi]} label={(m) => (m === tonic.midi ? [pitchName(tonic), '1'] : [])} description={`Piano keys with only ${spoken([tonic])} marked, as note 1`} />,
    answer: spell(notes), why: scaleFixes(tonic), shown: <ScaleKeys notes={notes} />,
  }
}
const Fixes = ({ tonic }: { tonic: string }) => <ul>{scaleFixes(note(`${tonic}4`)).map((line) => <li key={line}>{line}</li>)}</ul>

export const Scales = () => (
  <>
    <section>
      <p>A scale goes up by step and uses each letter once before it gets back to where it began. Every major scale has the same pattern of steps:</p>
      <p className="big-line">whole, whole, half, whole, whole, whole, half</p>
      <p>A half step goes to the very next key, black or white. A whole step misses one key out. Follow the arrows from C:</p>
      <ScaleKeys notes={major('C')} />
      <p>E to F and B to C have no black key between them, so they are the half steps. From C, they fall just where the pattern wants them, between notes 3 and 4 and notes 7 and 8. That is why C major is all white keys.</p>
      <p>Start anywhere else and those two half steps land in the wrong places. Black keys put them right.</p>
    </section>
    <section>
      <h2>The notes have jobs</h2>
      <p>Note 1 is the key note, or tonic: it sounds like home. Note 5 is the dominant, the strongest after it. Note 7 is a half step below home and leans up towards it.</p>
    </section>
    <section className="sheet-each">
      <h2>Example: build D major</h2>
      <h3>1. Write eight letters in order</h3>
      <p>Start and end on D: D&nbsp;E&nbsp;F&nbsp;G&nbsp;A&nbsp;B&nbsp;C&nbsp;D. Use every letter once, and don't add sharps or flats yet.</p>
      <h3>2. Check each step against the pattern</h3>
      <p>On the white keys, four steps don't fit. They are marked ✗:</p>
      <ScaleKeys notes={plain('D')} />
      <h3>3. Fix them from left to right</h3>
      <p>Move the second note of the step, and keep its letter:</p>
      <Fixes tonic="D" />
      <p>Four steps were wrong, but only two notes had to move. Raising F makes the step before it wider and the step after it narrower, so both come right.</p>
      <ScaleKeys notes={major('D')} />
    </section>
    <section className="sheet-each">
      <h2>Example: build F major</h2>
      <p>This time a step is too wide, so a note has to come down. The letters are F&nbsp;G&nbsp;A&nbsp;B&nbsp;C&nbsp;D&nbsp;E&nbsp;F:</p>
      <ScaleKeys notes={plain('F')} />
      <Fixes tonic="F" />
      <ScaleKeys notes={major('F')} />
      <p><strong>Why not call it A♯?</strong> It is the same key on the piano, but then the scale would have two As and no B. Using each letter once gives every note its own line or space on the staff.</p>
      <h3>Starting on a black key</h3>
      <p>The pattern works from any key. This is B♭ major:</p>
      <ScaleKeys notes={major('Bb')} />
    </section>
    <TryIt how="Build each major scale from the key that is marked. Write the eight letters, check the steps, then fix them. Play it to hear if it sounds right."
      tries={SCALE_TRIES.map(buildIt)} more="The worksheet for level 5 has more, with new questions each time." />
  </>
)

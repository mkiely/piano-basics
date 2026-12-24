import type { ReactNode } from 'react'
import { fullName, note } from '../music/theory.ts'
import { TIMES } from '../music/rhythm.ts'
import { fitsPath, lessonOf, type Level } from '../music/path.ts'
import { LANDMARKS, LINES_AND_SPACES } from '../music/staves.ts'
import { LOUDNESS, SPEED } from '../music/terms.ts'
import { worksheet, type Question, type Section } from '../music/worksheets.ts'
import { pianoRange } from '../piano.ts'
import { useData } from '../store.ts'
import { KeyDiagram } from './KeyDiagram.tsx'
import { Music, NamedNotes } from './Music.tsx'
import { BarExample, Symbol } from './Rhythm.tsx'
import { leadIn } from './Staff.tsx'
import { OctaveMap, StaffExamples, ValuesTable } from './Theory.tsx'
import { HomeChords, IntervalRow, InversionRow, MinorTable, NumeralTable, Pattern, SignatureOrder, Triads } from './TheoryHarmony.tsx'
import { Checks, ChordFingers, FivePlaces, Hands, ScaleFingers, Terms } from './TheoryPlaying.tsx'
import { Timer } from './Timer.tsx'

/** What to keep on the music stand for each level. The theory pages explain it. */
const SUMMARY: Record<number, () => ReactNode> = {
  1: () => (
    <>
      <OctaveMap />
      <p>The letters go A&nbsp;B&nbsp;C&nbsp;D&nbsp;E&nbsp;F&nbsp;G, then start again. C is just left of two black keys, and F is just left of three.</p>
      <Hands />
      <FivePlaces />
      <p><strong>Sit</strong> with level forearms, loose shoulders and flat feet. <strong>Play</strong> with curved fingers and level wrists.</p>
    </>
  ),
  2: () => (
    <>
      <p><strong>A step</strong> goes from a line to the next space, or a space to the next line. <strong>A skip</strong> goes from line to line, or space to space.</p>
      <h3>Landmark notes to count from</h3>
      <NamedNotes clef="grand" notes={LANDMARKS} width={380} />
      <h3>Note values</h3>
      <ValuesTable />
      <p>A dot adds half of the note's length again. Keep counting through rests.</p>
    </>
  ),
  3: () => (
    <>
      <StaffExamples examples={LINES_AND_SPACES} width={222} />
      <h3>Intervals: count the letters, including both ends</h3>
      <IntervalRow />
      <h3>Time signatures</h3>
      <p>The top number is how many beats are in each bar. The bottom number is the note that gets one beat: 4 for a quarter, 8 for an eighth.</p>
      <div className="bars">{TIMES.map(({ name, bar }) => <BarExample key={name} bar={bar} />)}</div>
    </>
  ),
  4: () => (
    <>
      <ul>
        <li><strong>A half step</strong> goes to the very next key. <strong>A whole step</strong> is two half steps. E to F and B to C are half steps.</li>
        <li><strong>♯</strong> raises a note by a half step, <strong>♭</strong> lowers it, and <strong>♮</strong> cancels either. Beside a note, they last until the end of the bar.</li>
      </ul>
      <OctaveMap />
      <h3>Key signatures</h3>
      <SignatureOrder />
      <ul>
        <li><strong>Sharps:</strong> the major key is a half step above the last sharp.</li>
        <li><strong>Flats:</strong> the major key is the last flat but one. One flat is F.</li>
      </ul>
    </>
  ),
  5: () => (
    <>
      <h3>Major scale: whole, whole, half, whole, whole, whole, half</h3>
      <Pattern tonic="C" />
      <Pattern tonic="G" />
      <Pattern tonic="F" />
      <h3>Chords</h3>
      <Triads />
      <ul>
        <li><strong>Major:</strong> 4 and 7 half steps above the root. <strong>Minor:</strong> 3 and 7.</li>
        <li><strong>Usual fingers:</strong> 1 3 5 in the right hand, and 5 3 1 in the left.</li>
      </ul>
      <h3>C major scale fingers</h3>
      <ScaleFingers only={['C']} />
    </>
  ),
  6: () => (
    <>
      <h3>Inversions: the root is the note just above the gap</h3>
      <InversionRow />
      <ChordFingers />
      <h3>Scales, one octave going up</h3>
      <ScaleFingers only={['C', 'G', 'D', 'F']} />
      <p>Coming down, use the same fingers in reverse.</p>
      <h3>Around the circle of fifths</h3>
      <p>Going up a fifth adds a sharp or takes away a flat: F (1 flat), C (none), G (1 sharp), D (2 sharps), A (3 sharps). Going down a fifth does the opposite.</p>
    </>
  ),
  7: () => (
    <>
      <h3>Minor keys</h3>
      <p>The relative minor starts three half steps below its major key, with the same signature. Harmonic minor also raises note 7.</p>
      <MinorTable />
      <Pattern tonic="A" kind="naturalMinor" />
      <Pattern tonic="A" kind="harmonicMinor" />
      <h3>Signs and words</h3>
      <div className="two-up"><Terms terms={LOUDNESS} /><Terms terms={SPEED} /></div>
    </>
  ),
  8: () => (
    <>
      <h3>Chords in a key</h3>
      <NumeralTable />
      <p>I is home, IV moves away, and V or V7 pulls back home.</p>
      <HomeChords />
      <h3>V7 chords</h3>
      <p>Build them on note 5 of the scale, 4, 7 and 10 half steps up: G7 is G&nbsp;B&nbsp;D&nbsp;F, D7 is D&nbsp;F♯&nbsp;A&nbsp;C, and C7 is C&nbsp;E&nbsp;G&nbsp;B♭.</p>
      <h3>Beyond the staff</h3>
      <div className="two-up">
        <NamedNotes clef="treble" notes={['G5', 'A5', 'B5', 'C6'].map(note)} width={220} />
        <NamedNotes clef="bass" notes={['F2', 'E2', 'D2', 'C2'].map(note)} width={220} />
      </div>
    </>
  ),
}

/** How a question's drawing is described, without giving the answer away. */
const describeMusic = ({ music, draw }: Question) =>
  draw ? `An empty ${music!.clef} staff` : `Question on ${music!.clef === 'grand' ? 'both staves' : `the ${music!.clef} staff`}`
const wide = ({ music }: Question) => leadIn(music!.key) + (music!.clef === 'grand' ? 16 : 0) + 20 + music!.steps.length * 28

/** Past this, six across would be too small to read. */
const NARROW = 115
const kindOf = (all: Question[]) => {
  if (all[0].marked !== undefined) return 'keyboards'
  if (all[0].symbol) return 'drawn'
  return !all[0].music ? 'worded' : all.some((q) => wide(q) > NARROW) ? 'drawn broad' : 'drawn'
}

function Asked({ question: q, answered }: { question: Question; answered?: boolean }) {
  // An answer that is only words doesn't need the question's drawing again.
  const drawn = q.music && (!answered || q.draw)
  return (
    <li>
      {q.ask && !answered && <span>{q.ask}</span>}
      {drawn && <Music clef={q.music!.clef} music={q.music!.key} steps={q.music!.steps} empty={q.draw && !answered} width={wide(q)}
        label={answered ? q.music!.steps[0].notes.map(fullName).join(', ') : describeMusic(q)} />}
      {q.marked !== undefined && !answered && <KeyDiagram from={note('C4').midi} to={note('B4').midi} label={(m) => (m === q.marked ? ['●'] : [])} description="One octave of keys from C up to B, with a dot on one white key" />}
      {q.symbol && !answered && <Symbol length={q.symbol} />}
      {answered ? <b>{q.answer}</b> : !q.draw && <span className="blank" aria-label="Write your answer here" />}
    </li>
  )
}
function Questions({ sections, answered }: { sections: Section[]; answered?: boolean }) {
  return sections.map(({ title, how, questions }) => (
    <section key={title}>
      <h3>{title}</h3>
      {!answered && <p>{how}</p>}
      <ol className={`questions ${answered && !questions[0].draw ? 'worded' : kindOf(questions)}`}>
        {questions.map((q, i) => <Asked key={i} question={q} answered={answered} />)}
      </ol>
    </section>
  ))
}

const DAYS = 7
const NameAndDate = () => <p className="fill-in"><span>Name</span><i /><span>Date</span><i /></p>

interface Props { level: Level; sheet: number; onNew: () => void; onExit: () => void }
/** A level's pages to print: a summary, a worksheet, its answers and a practice log. Marked by the player, and never needed for the test. */
export function Packet({ level, sheet, onNew, onExit }: Props) {
  const range = pianoRange(useData())
  const sections = worksheet(level.id, sheet)
  const title = `Level ${level.id}: ${level.name}`
  return (
    <main className="theory packet">
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Level {level.id}</button>
        <h1>{title}</h1>
        <span className="end"><button onClick={() => print()}>Print</button><Timer /></span>
      </header>
      <div className="screen-only">
        <p className="lead">Four parts, each on its own page: a summary, a worksheet, the answers and a practice log. To print only some, choose the pages when you print.</p>
        <div className="actions start"><button onClick={onNew}>New questions</button></div>
      </div>
      <section>
        <h2>{title}: summary</h2>
        {SUMMARY[level.id]()}
      </section>
      <section className="sheet-each">
        <h2>{title}: worksheet {sheet}</h2>
        <NameAndDate />
        <Questions sections={sections} />
      </section>
      <section className="sheet-each">
        <h2>{title}: answers to worksheet {sheet}</h2>
        <p>Mark it yourself. For anything you missed, read that part of the summary again.</p>
        <Questions sections={sections} answered />
      </section>
      <section className="sheet-each">
        <h2>{title}: practice log</h2>
        <p>Write the date at the top of a column, then your score or a tick for each lesson. A few minutes most days helps more than one long session.</p>
        <table className="log">
          <thead><tr><th>Date</th>{Array.from({ length: DAYS }, (_, i) => <td key={i} />)}</tr></thead>
          <tbody>
            {[...level.lessons.map(lessonOf).filter((l) => fitsPath(l, range)).map((l) => l.name), 'Rhythm, counted aloud', 'Minutes'].map((name) =>
              <tr key={name}><th>{name}</th>{Array.from({ length: DAYS }, (_, i) => <td key={i} />)}</tr>)}
          </tbody>
        </table>
        <h3>What the app can't hear</h3>
        <ul className="checks"><li>My shoulders and wrists stay loose.</li><li>I use the usual fingers.</li><li>The beat stays even.</li></ul>
        <h3>Check yourself</h3>
        <Checks level={level.id} />
      </section>
    </main>
  )
}

import type { ReactNode } from 'react'
import { topics, type Topic } from '../music/topics.ts'
import { blackGroups, keyNames, keysBetween, spokenKey } from '../music/keys.ts'
import { EVERY_NOTE, LANDMARKS, LEDGER, LINES_AND_SPACES, type StaffExample } from '../music/staves.ts'
import { alphabetFrom, fullName, isBlack, midiOf } from '../music/theory.ts'
import { COUNTING, DOTS, TIMES, VALUES } from '../music/rhythm.ts'
import { Card } from './Card.tsx'
import { CircleOfFifths } from './CircleOfFifths.tsx'
import { Header } from './Header.tsx'
import { KeyDiagram } from './KeyDiagram.tsx'
import { BarExample, Symbol } from './Rhythm.tsx'
import { NoteKeys } from './KeyPictures.tsx'
import { Music, NamedNotes } from './Music.tsx'
import { Chords, HalfSteps, Intervals, MinorKeys, RomanNumerals } from './TheoryHarmony.tsx'
import { KeySignatures, Scales } from './TheoryKeys.tsx'
import { Fingerings, Posture, Review, StaffPaper, Symbols } from './TheoryPlaying.tsx'

/** The list of theory pages. */
export function Theory({ onPick, onExit }: { onPick: (t: Topic) => void; onExit: () => void }) {
  return (
    <main>
      <Header title="Theory" back="Home" onExit={onExit} />
      <ul className="list">
        {topics.map((t) => <Card key={t.id} name={t.name} onPick={() => onPick(t)}><span>{t.blurb}</span></Card>)}
      </ul>
    </main>
  )
}

export function TheoryPage({ topic, onExit }: { topic: Topic; onExit: () => void }) {
  return (
    <main className="theory">
      <Header title={topic.name} back="Theory" onExit={onExit}><button onClick={() => print()}>Print</button></Header>
      {CONTENT[topic.id]()}
    </main>
  )
}

const Rows = ({ starts, step }: { starts: string[]; step?: number }) => (
  <ol className="alphabet">
    {starts.map((start) => (
      <li key={start}>{alphabetFrom(start, step).map((letter) => <span key={letter}>{letter}</span>)}</li>
    ))}
  </ol>
)

const Alphabet = () => (
  <>
    <section className="sheet-each">
      <h2>Forwards</h2>
      <p>Music uses only seven letters. After G they start again at A, all the way up the keyboard. Each white key to the right is the next letter.</p>
      <NoteKeys notes="A3 B3 C4 D4 E4 F4 G4 A4" from="A3" to="A4" hops={Array(7).fill('next')} />
      <Rows starts={alphabetFrom('A')} />
      <p>Say one row at a time until you can start from any letter without going back to A. That is how you count up from a note you know to one you don't.</p>
    </section>
    <section className="sheet-each">
      <h2>Backwards</h2>
      <p>Each white key to the left is the letter before. After A comes G again.</p>
      <NoteKeys notes="A4 G4 F4 E4 D4 C4 B3 A3" from="A3" to="A4" hops={Array(7).fill('back')} />
      <Rows starts={alphabetFrom('G', -1)} step={-1} />
      <p>Music goes down as often as up. Use these rows to count down from a note you know.</p>
    </section>
    <section className="sheet-each">
      <h2>Skips</h2>
      <p>Leave out every other letter. On a staff, this is how you go from one line to the next line, or from one space to the next space.</p>
      <NoteKeys notes="A3 C4 E4 G4" from="A3" to="A4" hops={Array(3).fill('skip')} />
      <Rows starts={alphabetFrom('A')} step={2} />
      <ul>
        <li><strong>Treble staff</strong>, from the bottom up: the lines are E&nbsp;G&nbsp;B&nbsp;D&nbsp;F and the spaces are F&nbsp;A&nbsp;C&nbsp;E.</li>
        <li><strong>Bass staff</strong>, from the bottom up: the lines are G&nbsp;B&nbsp;D&nbsp;F&nbsp;A and the spaces are A&nbsp;C&nbsp;E&nbsp;G.</li>
        <li><strong>Chords:</strong> any three letters in a row here make a basic chord, such as C&nbsp;E&nbsp;G or F&nbsp;A&nbsp;C.</li>
      </ul>
    </section>
  </>
)

const MIDDLE_C = midiOf('C4')
const OCTAVE = { from: MIDDLE_C, to: midiOf('B4') }
const THREE_OCTAVES = { from: midiOf('C3'), to: midiOf('B5') }
const groups = ({ from, to }: typeof OCTAVE, text: (size: number) => string) =>
  blackGroups(from, to).map((g) => ({ ...g, text: text((g.to - g.from) / 2 + 1) }))

/** One octave with every key named. */
export const OctaveMap = () => (
  <KeyDiagram
    {...OCTAVE}
    label={keyNames}
    above={groups(OCTAVE, (size) => `Group of ${size}`)}
    description={`The keys from C up to B, left to right: ${keysBetween(OCTAVE.from, OCTAVE.to).map((m) => `${spokenKey(m)}${isBlack(m) ? ' (black)' : ''}`).join(', ')}. The first two black keys are a group, and the other three are a group.`}
  />
)
const KeyboardMap = () => (
  <>
    <section>
      <p>The black keys come in groups of two and three. Those groups tell you which white key is which.</p>
      <OctaveMap />
      <ul>
        <li><strong>C</strong> is just left of each group of two. D is between those two black keys, and E is just right of them.</li>
        <li><strong>F</strong> is just left of each group of three. G and A are between those three black keys, and B is just right of them.</li>
      </ul>
    </section>
    <section>
      <h2>The pattern repeats</h2>
      <p>The same twelve keys repeat all the way along the piano. From any note to the next one with the same name is an octave.</p>
      <KeyDiagram
        {...THREE_OCTAVES}
        label={(m) => (isBlack(m) ? [] : keyNames(m))}
        above={groups(THREE_OCTAVES, String)}
        below={[{ from: MIDDLE_C, to: MIDDLE_C, text: 'Middle C' }]}
        description="Three octaves of keys. The black keys go two, three, two, three, two, three, and the white keys go C D E F G A B three times. The C that starts the second octave is middle C."
      />
      <p><strong>Middle C</strong> is the C nearest the middle of the piano. On a full-size piano with 88 keys, it is the fourth C from the left.</p>
    </section>
    <section>
      <h2>Black keys have two names</h2>
      <p>A sharp (♯) is the very next key to the right, and a flat (♭) is the very next key to the left. The black key between C and D is both C♯ and D♭. The written music shows which name to use.</p>
    </section>
    <section>
      <h2>Find a note</h2>
      <ol>
        <li><strong>Pick the group.</strong> C, D and E go with two black keys. F, G, A and B go with three.</li>
        <li><strong>Start just left of it</strong>, on C or F, and say the letters as you move right along the white keys.</li>
        <li><strong>For a sharp or flat</strong>, find the letter first, then move one key right for ♯ or left for ♭.</li>
      </ol>
      <p>To find B♭, go to a group of three. Say F, G, A, B, then move left to the black key.</p>
    </section>
  </>
)

export const StaffExamples = ({ examples, width }: { examples: StaffExample[]; width: number }) => (
  <div className="bars staves">
    {examples.map(({ staff, caption, notes }) => (
      <figure key={caption}><figcaption>{caption}</figcaption><NamedNotes clef={staff} notes={notes} width={width} /></figure>
    ))}
  </div>
)

const TheStaff = () => (
  <>
    <section>
      <p>A staff is five lines and the four spaces between them. The clef at the start tells you which notes they are. The number after a letter is the octave, which goes up by one at each C.</p>
      <ul>
        <li><strong>Treble clef:</strong> its curl goes around the line for G4, the second from the bottom.</li>
        <li><strong>Bass clef:</strong> its two dots sit either side of the line for F3, the second from the top.</li>
      </ul>
    </section>
    <section>
      <h2>Lines and spaces</h2>
      <p>Going up, lines and spaces take turns, and each one is the next letter.</p>
      <StaffExamples examples={LINES_AND_SPACES} width={222} />
    </section>
    <section>
      <h2>Middle C and ledger lines</h2>
      <p>Ledger lines are short lines that carry on past the staff. Middle C (C4) is one ledger line below the treble staff, or one above the bass staff. Both are the same key on the piano.</p>
      <StaffExamples examples={LEDGER} width={180} />
    </section>
    <section className="sheet-each">
      <div className="time">
        <div>
          <h2>Landmark notes</h2>
          <p>Learn these first, then count to other notes from the nearest one.</p>
          <ul>
            <li><strong>Clef lines:</strong> G4 and F3.</li>
            <li><strong>Every C:</strong> middle C, and the one inside each staff, C5 and C3.</li>
            <li><strong>Just outside:</strong> G5 on top of the treble staff, and F2 under the bass staff.</li>
          </ul>
        </div>
        <NamedNotes clef="grand" notes={LANDMARKS} width={340} />
      </div>
      <p>Here they are on the piano. The Fs and Gs mark the clef lines and the outer edges, with a C between each pair:</p>
      <KeyDiagram from={LANDMARKS[0].midi} to={LANDMARKS.at(-1)!.midi} lit={LANDMARKS.map((n) => n.midi)} below={LANDMARKS.map((n) => ({ from: n.midi, to: n.midi, text: fullName(n) }))}
        description={`Piano keys with the landmark notes marked, left to right: ${LANDMARKS.map(fullName).join(', ')}`} />
      <p><strong>A step</strong> goes from a line to the next space, or a space to the next line: one letter. <strong>A skip</strong> goes from line to line or space to space and misses out a letter. From G4, a step up is A4 and a skip up is B4.</p>
    </section>
  </>
)

const EveryNote = () => (
  <>
    <section>
      <p>Going up, each line and space is the next letter. After G comes A again.</p>
    </section>
    <section className="broad">
      <div className="every-note" tabIndex={0} role="group" aria-label="Every note, scrolls sideways on a small screen">
        <Music clef="grand" steps={EVERY_NOTE} labels tags width={552}
          label={`Every note on both staves, left to right: ${EVERY_NOTE.map((s) => fullName(s.notes[0])).join(', ')}. ${EVERY_NOTE.filter((s) => s.notes.length > 1).map((s) => fullName(s.notes[0])).join(', ')} are shown on both staves.`} />
      </div>
    </section>
    <section>
      <h2>Between the staves</h2>
      <p>Only B3, middle C and D4 fit between the top line of the bass staff (A3) and the bottom line of the treble staff (E4). Each can be written near either staff, so they appear twice here, one above the other. Both are the same key on the piano.</p>
      <p>The wide gap is only there to leave room for the notes. No others are missing from it.</p>
    </section>
    <section>
      <h2>Outside the staves</h2>
      <p>The letters carry on in the same order above the treble staff and below the bass staff, on ledger lines and in the spaces between them.</p>
    </section>
  </>
)

const Circle = () => (
  <>
    <CircleOfFifths />
    <section className="sheet-each">
      <h2>How it works</h2>
      <p>On the keys, going clockwise means moving up seven half steps each time. From C you reach G, then D:</p>
      <NoteKeys notes="C4 G4 D5" from="C4" to="D5" hops={['a fifth up', 'a fifth up']} />
      <ul>
        <li><strong>Clockwise</strong>, each key starts a fifth higher than the last. A fifth spans five letters, counting both ends: C&nbsp;D&nbsp;E&nbsp;F&nbsp;G. Each step adds a sharp or takes away a flat.</li>
        <li><strong>Anticlockwise</strong>, each key starts a fifth lower. Each step adds a flat or takes away a sharp.</li>
        <li><strong>The inner ring</strong> has the relative minor of each major key. Both use the same sharps or flats. The minor starts three half steps lower, as A minor does from C major.</li>
        <li><strong>At the bottom</strong>, three places have two names. F♯ and G♭ major use the same piano keys, written in two ways.</li>
      </ul>
    </section>
    <section>
      <h2>How to use it</h2>
      <ul>
        <li><strong>Name a key.</strong> Count the sharps or flats at the start of the music and find that number on the circle. The piece is probably in that major key or the minor key inside it.</li>
        <li><strong>Find chords that go together.</strong> A major key, the keys on either side of it and the three minors inside them give its six most common chords. Around C, those are F, C, G, Dm, Am and Em.</li>
      </ul>
    </section>
  </>
)

export const ValuesTable = () => (
  <table className="values">
    <thead><tr><th>Name</th><th>Note</th><th>Rest</th><th>Lasts</th></tr></thead>
    <tbody>
      {VALUES.map((v) => (
        <tr key={v.name}><th>{v.name}</th><td><Symbol length={v.length} /></td><td><Symbol length={v.rest} /></td><td>{v.beats}</td></tr>
      ))}
    </tbody>
  </table>
)
const NoteValues = () => (
  <>
    <section>
      <p>The shape of a note tells you how long it lasts. A rest is a silence, and there is one for each length.</p>
      <ValuesTable />
      <p>Whole and half rests are the same block: a whole rest hangs from a line and a half rest sits on one.</p>
      <p>These beats are for music that counts in quarter notes, which most beginner music does.</p>
    </section>
    <section>
      <h2>Each one is half the last</h2>
      <div className="halves">
        {VALUES.map((v) => (
          <div key={v.name}>
            <span>{v.count} {v.plural}</span>
            <span aria-hidden="true">{Array.from({ length: v.count }, (_, i) => <i key={i} />)}</span>
          </div>
        ))}
      </div>
    </section>
    <section className="sheet-each">
      <h2>Counting</h2>
      <p>Count the beats evenly, and say “and” (&amp;) halfway between them. For sixteenths, say “1 e and a”. Keep counting through rests.</p>
      <div className="bars">{COUNTING.map((bar, i) => <BarExample key={i} bar={bar} />)}</div>
    </section>
    <section>
      <h2>Dots and ties</h2>
      <p>A dot after a note adds half its length again. A dotted half lasts 2 + 1 = 3 beats, and a dotted quarter 1 + ½ = 1½ beats.</p>
      <div className="bars">{DOTS.map((bar, i) => <BarExample key={i} bar={bar} />)}</div>
      <p>A tie is a curve joining two notes of the same pitch. Play the first and hold it for the length of both.</p>
    </section>
  </>
)

const TimeSignatures = () => (
  <>
    <section>
      <p>Music is divided into bars, also called measures, by lines down the staff. The two numbers at the start say what fits in each bar.</p>
      <ul>
        <li><strong>The top number</strong> is how many beats to count in each bar.</li>
        <li><strong>The bottom number</strong> is the note that gets one count: 2 for a half note, 4 for a quarter and 8 for an eighth.</li>
      </ul>
      <p>Any mix of notes and rests can fill a bar, as long as it adds up. The first beat of each bar is the strongest.</p>
    </section>
    {TIMES.map(({ name, bar, about }) => (
      <section key={name} className="time">
        <div><h2>{name}</h2><p>{about}</p></div>
        <BarExample bar={bar} />
      </section>
    ))}
    <section>
      <h2>Try it</h2>
      <p>Set the metronome's beats in a bar to match the top number, then count aloud with it. Clap on every 1.</p>
    </section>
  </>
)

const CONTENT: Record<Topic['id'], () => ReactNode> = {
  alphabet: Alphabet, 'keyboard-map': KeyboardMap, staff: TheStaff, 'every-note': EveryNote, 'circle-of-fifths': Circle, 'note-values': NoteValues, 'time-signatures': TimeSignatures,
  posture: Posture, fingerings: Fingerings, symbols: Symbols, review: Review, 'staff-paper': StaffPaper,
  intervals: Intervals, 'half-steps': HalfSteps, 'key-signatures': KeySignatures, scales: Scales, chords: Chords, 'minor-keys': MinorKeys, 'roman-numerals': RomanNumerals,
}

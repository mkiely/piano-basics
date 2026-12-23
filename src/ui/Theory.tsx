import type { ReactNode } from 'react'
import { topics, type Topic } from '../music/topics.ts'
import { alphabetFrom } from '../music/theory.ts'
import { COUNTING, DOTS, TIMES, VALUES } from '../music/rhythm.ts'
import { Card } from './Card.tsx'
import { CircleOfFifths } from './CircleOfFifths.tsx'
import { BarExample, Symbol } from './Rhythm.tsx'

/** The list of theory pages. */
export function Theory({ onPick, onExit }: { onPick: (t: Topic) => void; onExit: () => void }) {
  return (
    <main>
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Home</button>
        <h1>Theory</h1>
        <span />
      </header>
      <ul className="list">
        {topics.map((t) => <Card key={t.id} name={t.name} onPick={() => onPick(t)}><span>{t.blurb}</span></Card>)}
      </ul>
    </main>
  )
}

export function TheoryPage({ topic, onExit }: { topic: Topic; onExit: () => void }) {
  return (
    <main className="theory">
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Theory</button>
        <h1>{topic.name}</h1>
        <button className="end" onClick={() => print()}>Print</button>
      </header>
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
      <Rows starts={alphabetFrom('A')} />
      <p>Say one row at a time until you can start from any letter without going back to A. That is how you count up from a note you know to one you don't.</p>
    </section>
    <section className="sheet-each">
      <h2>Backwards</h2>
      <p>Each white key to the left is the letter before. After A comes G again.</p>
      <Rows starts={alphabetFrom('G', -1)} step={-1} />
      <p>Music goes down as often as up. Use these rows to count down from a note you know.</p>
    </section>
    <section className="sheet-each">
      <h2>Skips</h2>
      <p>Leave out every other letter. On a staff, this is how you go from one line to the next line, or from one space to the next space.</p>
      <Rows starts={alphabetFrom('A')} step={2} />
      <ul>
        <li><strong>Treble staff</strong>, from the bottom up: the lines are E&nbsp;G&nbsp;B&nbsp;D&nbsp;F and the spaces are F&nbsp;A&nbsp;C&nbsp;E.</li>
        <li><strong>Bass staff</strong>, from the bottom up: the lines are G&nbsp;B&nbsp;D&nbsp;F&nbsp;A and the spaces are A&nbsp;C&nbsp;E&nbsp;G.</li>
        <li><strong>Chords:</strong> any three letters in a row here make a basic chord, such as C&nbsp;E&nbsp;G or F&nbsp;A&nbsp;C.</li>
      </ul>
    </section>
  </>
)

const Circle = () => (
  <>
    <CircleOfFifths />
    <section>
      <h2>How it works</h2>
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

const NoteValues = () => (
  <>
    <section>
      <p>The shape of a note tells you how long it lasts. A rest is a silence, and there is one for each length.</p>
      <table className="values">
        <thead><tr><th>Name</th><th>Note</th><th>Rest</th><th>Lasts</th></tr></thead>
        <tbody>
          {VALUES.map((v) => (
            <tr key={v.name}><th>{v.name}</th><td><Symbol length={v.length} /></td><td><Symbol length={v.rest} /></td><td>{v.beats}</td></tr>
          ))}
        </tbody>
      </table>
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
  alphabet: Alphabet, 'circle-of-fifths': Circle, 'note-values': NoteValues, 'time-signatures': TimeSignatures,
}

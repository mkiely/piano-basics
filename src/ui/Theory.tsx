import { topics, type Topic } from '../music/topics.ts'
import { alphabetFrom } from '../music/theory.ts'
import { Card } from './Card.tsx'
import { CircleOfFifths } from './CircleOfFifths.tsx'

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
      {topic.id === 'alphabet' ? <Alphabet /> : <Circle />}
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

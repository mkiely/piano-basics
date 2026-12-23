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

const Alphabet = () => (
  <>
    <p>Music uses only seven letters. After G they start again at A, all the way up the keyboard. Each white key to the right is the next letter.</p>
    <ol className="alphabet">
      {alphabetFrom('A').map((start) => (
        <li key={start}>{alphabetFrom(start).map((letter) => <span key={letter}>{letter}</span>)}</li>
      ))}
    </ol>
    <p>Say one row at a time until you can start from any letter without going back to A. That is how you count up from a note you know to one you don't.</p>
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

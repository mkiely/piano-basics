import { chordFingers, fiveFinger, MAJOR_FINGERS, scaleFingers, type Hand } from '../music/fingering.ts'
import { spell } from '../music/harmony.ts'
import { levels } from '../music/path.ts'
import { LOUDNESS, SIGNS, SPEED, WORDS, type Term } from '../music/terms.ts'
import { chord, note, pitchName, scale } from '../music/theory.ts'
import { topics } from '../music/topics.ts'
import { OpenHand, Words } from './HandShape.tsx'
import { KeyDiagram } from './KeyDiagram.tsx'
import { HandKeys } from './KeyPictures.tsx'
import { Music } from './Music.tsx'

// ---- Posture

export const Hands = () => (
  <svg className="hands" viewBox="0 0 12 6.6" role="img" aria-label="Two hands seen from above, palms down. On each, the thumb is finger 1 and the little finger is finger 5. The thumbs point towards each other.">
    {(['left', 'right'] as const).map((side) => (
      <g key={side} transform={`translate(${side === 'left' ? 3 : 9} 3.2)`}>
        <OpenHand side={side} />
        <Words x={side === 'left' ? -0.3 : 0.3} y={2} size={0.45}>{side === 'left' ? 'Left' : 'Right'}</Words>
      </g>
    ))}
  </svg>
)
export const FivePlaces = () => (
  <div className="two-up">
    <figure><figcaption>Left hand, from C3 up to G3</figcaption><HandKeys hand="left" notes="C3 D3 E3 F3 G3" fingers={(notes) => notes.map((_, i) => fiveFinger(i, 'left'))} from="C3" to="C4" /></figure>
    <figure><figcaption>Right hand, from middle C up to G4</figcaption><HandKeys hand="right" notes="C4 D4 E4 F4 G4" fingers={(notes) => notes.map((_, i) => fiveFinger(i, 'right'))} from="C4" to="C5" /></figure>
  </div>
)
export const Posture = () => (
  <>
    <section>
      <h2>Finger numbers</h2>
      <p>Fingers are numbered from the thumb: 1 is the thumb and 5 is the little finger, in both hands. Small numbers beside notes in printed music mean fingers.</p>
      <Hands />
      <FivePlaces />
    </section>
    <section>
      <h2>How to sit</h2>
      <ul>
        <li><strong>Height:</strong> your forearms are about level with the keys. Raise the seat, or sit on something firm.</li>
        <li><strong>Distance:</strong> your elbows are a little in front of your body, and you can reach every key without leaning back.</li>
        <li><strong>Feet:</strong> flat on the floor, with your weight forward on the seat.</li>
        <li><strong>Shoulders:</strong> low and loose. Check them often, because they creep up when the music gets hard.</li>
      </ul>
    </section>
    <section>
      <h2>How to hold your hands</h2>
      <ul>
        <li><strong>Curved fingers</strong>, as if resting on a ball. Play with the fingertips, and with the side of the thumb.</li>
        <li><strong>Level wrists</strong>, neither dropped nor lifted high.</li>
        <li><strong>Quiet hands:</strong> fingers stay close to the keys when they aren't playing.</li>
      </ul>
      <p>The app can't see how you sit or which finger you use, so look down now and then and check. Playing should never hurt. If it does, stop and rest, and ask a teacher or a doctor if it comes back.</p>
    </section>
  </>
)

// ---- Fingerings

const row = (fingers: number[]) => fingers.join(' ')
const SCALE_KEYS = (hand: Hand) => {
  const [from, fingers] = [hand === 'right' ? 'C4' : 'C3', scaleFingers(note('C4'), hand)!]
  const notes = scale(note(from), 'major').map((n) => n.midi)
  return <KeyDiagram from={notes[0]} to={notes[7]} label={(m) => (notes.includes(m) ? [String(fingers[notes.indexOf(m)])] : [])} description={`C major, ${hand} hand, one octave going up: fingers ${row(fingers)}`} />
}
/** Neighbouring scales with the same fingers share a row. */
const sharing = (only?: string[]) => MAJOR_FINGERS.filter((f) => !only || only.includes(f.tonic)).reduce<{ names: string[]; right: string; left: string }[]>((rows, f) => {
  const [name, right, left, last] = [pitchName(note(`${f.tonic}4`)), row(f.right), row(f.left), rows.at(-1)]
  if (last?.right === right && last.left === left) last.names.push(name)
  else rows.push({ names: [name], right, left })
  return rows
}, [])
export const ScaleFingers = ({ only }: { only?: string[] }) => (
  <table className="facts">
    <thead><tr><th>Major scale</th><th>Right hand</th><th>Left hand</th></tr></thead>
    <tbody>{sharing(only).map(({ names, right, left }) => <tr key={names[0]}><th>{names.join(', ')}</th><td>{right}</td><td>{left}</td></tr>)}</tbody>
  </table>
)
const SHAPES = [
  ...['Root position', '1st inversion', '2nd inversion'].map((name, i) => ({ name, notes: chord(note('C4'), 'major', i).notes })),
  { name: 'Seventh chord', notes: chord(note('G4'), 'dom7').notes },
  { name: 'V7 without its 5th', notes: ['B3', 'F4', 'G4'].map(note) },
]
export const ChordFingers = () => (
  <table className="facts">
    <thead><tr><th>Chord shape</th><th>Such as</th><th>Right hand</th><th>Left hand</th></tr></thead>
    <tbody>{SHAPES.map(({ name, notes }) => <tr key={name}><th>{name}</th><td>{spell(notes)}</td><td>{row(chordFingers(notes, 'right')!)}</td><td>{row(chordFingers(notes, 'left')!)}</td></tr>)}</tbody>
  </table>
)
/** C major in each inversion, with the keys to draw around it. */
const CHORD_PLACES = {
  left: [['root position', 'C3 E3 G3', 'C3', 'C4'], ['1st inversion', 'E3 G3 C4', 'C3', 'C4'], ['2nd inversion', 'G3 C4 E4', 'F3', 'F4']],
  right: [['root position', 'C4 E4 G4', 'C4', 'C5'], ['1st inversion', 'E4 G4 C5', 'C4', 'C5'], ['2nd inversion', 'G4 C5 E5', 'F4', 'F5']],
}
export const Fingerings = () => (
  <>
    <section>
      <p>Fingers count from 1, the thumb, to 5. These are the usual ones, written from the lowest note up. Hands differ, so a teacher may suggest others.</p>
      <div className="two-up">
        <figure><figcaption>C major, left hand</figcaption>{SCALE_KEYS('left')}</figure>
        <figure><figcaption>C major, right hand</figcaption>{SCALE_KEYS('right')}</figure>
      </div>
    </section>
    <section>
      <h2>Scales, one octave going up</h2>
      <ScaleFingers />
      <ul>
        <li><strong>Going down</strong>, use the same fingers in reverse.</li>
        <li><strong>Right hand, going up:</strong> the thumb passes under. <strong>Left hand, going up:</strong> finger 3 or 4 crosses over the thumb.</li>
        <li><strong>The thumb stays on white keys.</strong> That is why scales that start on a black key start on another finger.</li>
        <li><strong>A, E and D minor</strong>, natural and harmonic, use the same fingers as C major.</li>
      </ul>
    </section>
    <section className="sheet-each">
      <h2>Chords</h2>
      <p>C major in each position. The thumb and little finger take the outside notes, and the finger between them changes:</p>
      {(['left', 'right'] as const).map((hand) => (
        <div key={hand} className="keys-row">
          {CHORD_PLACES[hand].map(([name, notes, from, to]) => (
            <figure key={name}><figcaption>{hand === 'left' ? 'Left' : 'Right'} hand, {name}</figcaption><HandKeys hand={hand} notes={notes} fingers={(n) => chordFingers(n, hand)!} from={from} to={to} /></figure>
          ))}
        </div>
      ))}
      <ChordFingers />
      <p>In the right hand's 2nd inversion, some teachers use 1 2 4. Use what lets your hand stay loose.</p>
    </section>
  </>
)

// ---- Symbols

export const Terms = ({ terms }: { terms: Term[] }) => (
  <table className="facts terms">
    <tbody>{terms.map((t) => <tr key={t.name}><th>{t.glyph && <span className="glyph" aria-hidden="true">{t.glyph}</span>} {t.name}</th><td>{t.meaning}</td></tr>)}</tbody>
  </table>
)
/** Two notes joined by a curve. */
const Curve = ({ to, label }: { to: number; label: string }) => (
  <svg className="curve" viewBox="0 0 120 70" role="img" aria-label={label}>
    {[16, 24, 32, 40, 48].map((y) => <line key={y} x1="0" x2="120" y1={y} y2={y} />)}
    {[[30, 36], [90, to]].map(([x, y]) => <g key={x}><ellipse cx={x} cy={y} rx="5.2" ry="3.8" transform={`rotate(-20 ${x} ${y})`} /><path d={`M${x + 4.8} ${y - 1}V${y - 29}`} /></g>)}
    <path d={`M31 45Q60 ${to < 36 ? 60 : 64} 89 ${to + 9}`} />
  </svg>
)
export const Symbols = () => (
  <>
    <section className="two-up">
      <div><h2>Loud and soft</h2><Terms terms={LOUDNESS} /></div>
      <div><h2>Fast and slow</h2><Terms terms={SPEED} /></div>
    </section>
    <section>
      <h2>Ties and slurs</h2>
      <div className="two-up">
        <figure><Curve to={36} label="A tie: two notes on the same space, joined by a curve" /><figcaption><strong>A tie</strong> joins two notes of the same pitch. Play the first and hold it for both.</figcaption></figure>
        <figure><Curve to={28} label="A slur: two notes at different heights, joined by a curve" /><figcaption><strong>A slur</strong> joins different notes. Play them smoothly, without a gap.</figcaption></figure>
      </div>
    </section>
    <section className="two-up">
      <div><h2>Signs</h2><Terms terms={SIGNS} /></div>
      <div><h2>Other words</h2><Terms terms={WORDS} /><p>The app doesn't check any of these. Listen to yourself, or record yourself and listen afterwards.</p></div>
    </section>
  </>
)

// ---- Review

const CHECKS: Record<number, string[]> = {
  1: ['I can name any white key without counting from C.', 'I can say the alphabet backwards from any letter.', 'I know which finger is 4 in each hand.'],
  2: ['I can tell a step from a skip at a glance.', 'I can find the landmark notes on both staves.', 'I can count whole, half, quarter and eighth notes aloud.'],
  3: ['I can name every line and space on both staves.', 'I can name intervals up to a 5th by their look.', 'I can say what both numbers in 3/4 mean.'],
  4: ['I can find the half steps between white keys.', 'I can say the sharps and flats in order.', 'I can name a major key from its signature.'],
  5: ['I can build a major scale from its pattern of steps.', 'I can spell a major and a minor chord on any white key.', 'I can hear whether a chord is major or minor.'],
  6: ['I can find the root of a chord in any inversion.', 'I can play C, G, F and D major with the usual fingers in each hand.', 'I can name the keys next to C, G and F on the circle.'],
  7: ['I can name the relative minor of C, G, F and D.', 'I can say which note a harmonic minor scale raises.', 'I know what p, f, crescendo and a slur ask me to do.'],
  8: ['I can name I, IV and V in C, G and F.', 'I can play I IV V7 I with each hand.', 'I can read two or three ledger lines without counting them all.'],
}
export const Checks = ({ level }: { level: number }) => <ul className="checks">{CHECKS[level].map((c) => <li key={c}>{c}</li>)}</ul>
export const Review = () => (
  <>
    <section><p>Tick what you can do without looking anything up. For anything else, read the pages named beside the level again.</p></section>
    <div className="review">
      {levels.map((l) => (
        <section key={l.id}>
          <h2>{l.id}. {l.name}</h2>
          <Checks level={l.id} />
          <p>Read: {topics.filter((t) => t.id !== 'review' && l.theory.includes(t.id)).map((t, i) => <span key={t.id}>{i > 0 && ', '}<a href={`#/theory/${t.id}`}>{t.name}</a></span>)}</p>
        </section>
      ))}
    </div>
  </>
)

// ---- Staff paper

export const StaffPaper = () => (
  <section className="staff-paper">
    {Array.from({ length: 5 }, (_, i) => <Music key={i} clef="grand" steps={[{ notes: [] }]} width={760} label="Both staves, empty" />)}
  </section>
)

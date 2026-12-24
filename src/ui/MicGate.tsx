import { simulated } from '../audio/mic.ts'
import { isMicError, MIC_HELP, safariTip, type MicState } from './useMic.ts'

/** Asks for the microphone, and explains what went wrong if it can't be used. */
export const MicGate = ({ state, onStart }: { state: MicState; onStart: () => void }) => (
  <div className="mic-gate">
    <p>{isMicError(state)
      ? MIC_HELP[state]
      : 'Piano Basics listens to your piano and checks the notes you play. Sound is checked on this device and never recorded or sent.'}
      {safariTip && !isMicError(state) && <small>{safariTip}</small>}</p>
    <button className="primary" onClick={onStart} disabled={state === 'starting'}>
      {state === 'starting' ? 'Starting…' : isMicError(state) ? 'Try again' : simulated ? 'Start simulator' : 'Turn on microphone'}
    </button>
  </div>
)

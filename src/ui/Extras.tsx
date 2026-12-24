import { useEffect, useRef } from 'react'
import { update, useData } from '../store.ts'
import { FingersIcon, MoreIcon, ReferenceIcon } from './icons.tsx'
import { Metronome, MetronomeFace, useBeat } from './Metronome.tsx'

/** Where the row is too narrow for every button. The same query is in `styles.css`. */
const NARROW = '(max-width: 640px), (orientation: portrait) and (max-width: 740px)'

interface Props {
  /** The lesson has fingerings to show. */
  hasFingers: boolean
  /** The keys are showing, so fingers can be. */
  showKeys: boolean
}

/** The controls that aren't about the current note. They are part of the row, or behind "More" where it is narrow. */
export function Extras({ hasFingers, showKeys }: Props) {
  const data = useData()
  const beat = useBeat()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const query = matchMedia(NARROW)
    // After the device is turned these are in the row, not in a panel.
    const close = () => panel.current?.hidePopover()
    query.addEventListener('change', close)
    return () => query.removeEventListener('change', close)
  }, [])
  return (
    <>
      {/* Shows the beat while the metronome's own button is out of sight. */}
      <button className="tool more-tools" popoverTarget="more-tools" aria-label="More" title="More">
        {beat === null ? <MoreIcon /> : <MetronomeFace beat={beat} />}
      </button>
      <div id="more-tools" className="extras" popover="auto" ref={panel}>
        {hasFingers && (
          <button className="tool" aria-pressed={data.showFingers} aria-label="Fingers" title="Show which finger to use" disabled={!showKeys}
            onClick={() => update({ showFingers: !data.showFingers })}><FingersIcon /><span>Fingers</span></button>
        )}
        <button className="tool brief" aria-pressed={data.showReferences} aria-label="Reference notes" title="Label a few notes on the staff to count from"
          onClick={() => update({ showReferences: !data.showReferences })}><ReferenceIcon /><span>Reference notes</span></button>
        <Metronome beat={beat} />
      </div>
    </>
  )
}

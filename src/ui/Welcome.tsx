import { useEffect, useRef } from 'react'
import { currentProfile, noteNameAsked, renameProfile } from '../store.ts'
import { NameForm } from './Profiles.tsx'

/** Asks a new player for a name. It names the profile they already have, so anything they've played is kept. */
export function Welcome() {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = currentProfile()
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal()
  }, [])
  return (
    // Escape closes it without an answer from the form.
    <dialog ref={dialog} className="panel" aria-labelledby="welcome" onClose={noteNameAsked}>
      <h2 id="welcome">Who's playing?</h2>
      <p>Make a profile to keep your scores and practice time under your name. It isn't an account: everything stays on this device.</p>
      <NameForm label="Your name" start="" id={id} cancel="Not now" save={(name) => renameProfile(id, name)} onClose={noteNameAsked} />
    </dialog>
  )
}

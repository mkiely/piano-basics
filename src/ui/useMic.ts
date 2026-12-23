import { useCallback, useEffect, useState } from 'react'
import { mic, type MicError } from '../audio/mic.ts'

export type MicState = 'off' | 'starting' | 'on' | MicError

export function useMic(): [MicState, () => void] {
  const [state, set] = useState<MicState>(mic.running ? 'on' : 'off')
  const start = useCallback(() => {
    set('starting')
    mic.start().then(() => set('on'), (e: MicError) => set(e))
  }, [])
  useEffect(() => {
    if (mic.running) void mic.start() // cancels a pending release
    mic.onlost = () => set('off')
    // Never listen in the background.
    const hide = () => {
      if (document.hidden) {
        mic.stop()
        set((s) => (s === 'on' ? 'off' : s))
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      mic.onlost = null
      mic.release()
    }
  }, [])
  return [state, start]
}

export const MIC_HELP: Record<MicError, string> = {
  denied: 'Microphone access is blocked. Allow it for this site in your browser settings, then try again.',
  missing: 'No microphone was found. Connect one, then try again.',
  insecure: 'The microphone only works over a secure (https) address. Open the app from its https link.',
  failed: 'The microphone could not start. Close other apps that may be using it, then try again.',
}
export const silentHelp = () =>
  `No sound at all is coming from ${mic.device ? `"${mic.device}"` : 'the microphone'}. Check that it isn't muted, that the right input is chosen in your sound settings, and that your browser is allowed to use the microphone in your system's privacy settings.`
export const isMicError = (s: MicState): s is MicError => s in MIC_HELP

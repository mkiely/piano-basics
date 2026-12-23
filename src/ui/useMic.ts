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
    let live = true
    // Skip our own button when the browser won't need to ask. If it fails, the button is the fallback.
    const resume = async () => {
      if (!mic.running && !(await mic.remembered())) return
      if (!live || document.hidden) return
      set((s) => (s === 'on' ? s : 'starting'))
      mic.start().then(() => live && set('on'), () => live && set('off'))
    }
    void resume()
    mic.onlost = () => set('off')
    // Never listen in the background, but carry on when the player comes back.
    let wasOn = false
    const hide = () => {
      if (!document.hidden) {
        if (wasOn) void resume()
        wasOn = false
      } else {
        wasOn = mic.running
        mic.stop()
        set((s) => (s === 'on' ? 'off' : s))
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      live = false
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
const touch = navigator.maxTouchPoints > 1
/** Safari asks on every visit unless told otherwise, and only the player can change that. */
export const safariTip = !/safari/i.test(navigator.userAgent) || /chrome|chromium|android|crios|fxios|edg/i.test(navigator.userAgent)
  ? null
  : touch
    ? 'Safari asks on every visit. To stop that, open the page menu in the address bar, choose Website Settings, and set Microphone to Allow.'
    : 'Safari asks on every visit. To stop that, open the Safari menu, choose Settings for this website, and set Microphone to Allow.'

export const silentHelp = () =>
  `No sound at all is coming from ${mic.device ? `"${mic.device}"` : 'the microphone'}. Check that it isn't muted, that the right input is chosen in your sound settings, and that your browser is allowed to use the microphone in your system's privacy settings.`
export const isMicError = (s: MicState): s is MicError => s in MIC_HELP

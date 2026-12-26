import { useEffect, useState } from 'react'

const loaded = Promise.all([document.fonts.load('30px Bravura'), document.fonts.load('14px Academico')]).catch(() => {})

/** Whether music can be drawn. Without its fonts, VexFlow would measure it wrongly. */
export function useMusicFonts() {
  const [ready, setReady] = useState(false)
  useEffect(() => { void loaded.then(() => setReady(true)) }, [])
  return ready
}

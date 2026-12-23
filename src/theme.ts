import { getData, subscribe } from './store.ts'

/** Keep the page in the chosen theme. The colours are in styles.css. */
export function startTheme() {
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const apply = () => {
    const { theme } = getData()
    root.dataset.theme = theme === 'device' ? (dark.matches ? 'dark' : 'light') : theme
    // The browser's own bars. index.html has one tag for light and one for dark.
    const ground = getComputedStyle(root).getPropertyValue('--ground').trim()
    for (const tag of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) tag.content = ground
  }
  apply()
  subscribe(apply)
  dark.addEventListener('change', apply)
}

import { registerSW } from 'virtual:pwa-register'

const atHome = () => /^#?\/?$/.test(location.hash)

/** Keep the installed app up to date without ever reloading during a lesson. */
export function startUpdates() {
  let ready = false
  const reload = () => {
    if (ready && atHome()) location.reload()
  }
  addEventListener('hashchange', reload)
  registerSW({
    immediate: true,
    onNeedReload() {
      ready = true
      reload()
    },
    onRegisteredSW(_, registration) {
      // Home Screen apps can stay open for days, so also look for updates when the player returns.
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) registration?.update().catch(() => {})
      })
    },
  })
}

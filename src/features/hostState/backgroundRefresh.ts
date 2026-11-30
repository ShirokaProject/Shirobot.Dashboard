import { onBeforeUnmount, onMounted } from 'vue'
import { hasPendingHostChange } from '../../api/core/http'
import { createRefreshGate } from './refreshGate'

/**
 * The host changes without this page doing anything: nightly automatic updates, the console or another
 * Dashboard. Refreshes when the page becomes visible again and every interval while it stays visible,
 * so a tab left open overnight does not keep showing replaced versions.
 */
export function useBackgroundRefresh(refresh: () => Promise<unknown>, intervalMs = 60_000) {
  const gate = createRefreshGate(refresh, {
    isVisible: () => document.visibilityState !== 'hidden',
    isBusy: hasPendingHostChange
  })
  let interval: number | undefined

  function onVisibilityChange() {
    if (document.visibilityState === 'visible') void gate.trigger()
  }

  onMounted(() => {
    interval = window.setInterval(() => { void gate.trigger() }, intervalMs)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    window.clearInterval(interval)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })
}

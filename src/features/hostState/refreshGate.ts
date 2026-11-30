/**
 * Runs a background refresh at most once at a time, and not while the page is hidden or the host is
 * being changed (the page reloads its own data after that). A trigger that arrives during a refresh
 * runs once more when it ends, so the last change is never missed.
 */
export function createRefreshGate(
  refresh: () => Promise<unknown>,
  options: { isVisible: () => boolean, isBusy: () => boolean }
) {
  let running = false
  let queued = false

  async function trigger(): Promise<void> {
    if (!options.isVisible() || options.isBusy()) return
    if (running) {
      queued = true
      return
    }

    running = true
    try {
      await refresh()
    } catch {
      // A background refresh keeps what is shown; the next one retries.
    } finally {
      running = false
    }

    if (queued) {
      queued = false
      await trigger()
    }
  }

  return { trigger }
}

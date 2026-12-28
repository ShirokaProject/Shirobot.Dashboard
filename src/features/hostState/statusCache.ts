// Short-lived, in-memory snapshots only. Never share requests between sessions.
export function createStatusCache(ttl = 1200) {
  type Entry = { request: Promise<unknown>; expires: number }
  const entries = new Map<string, Entry>()
  let session = -1
  function clear() {
    entries.clear()
  }
  function read<T>(scope: number, path: string, load: () => Promise<T>): Promise<T> {
    if (scope !== session) {
      clear()
      session = scope
    }
    const cached = entries.get(path)
    const now = performance.now()
    if (cached && now < cached.expires) return cached.request as Promise<T>

    const entry: Entry = { request: load(), expires: Infinity }
    entries.set(path, entry)
    entry.request = entry.request.then(value => {
      // A write may have invalidated this read while the server was responding.
      if (entries.get(path) !== entry && session === scope) return read(scope, path, load)
      entry.expires = now + ttl
      return value
    }, error => {
      if (entries.get(path) === entry) entries.delete(path)
      throw error
    })
    return entry.request as Promise<T>
  }
  return { read, clear }
}

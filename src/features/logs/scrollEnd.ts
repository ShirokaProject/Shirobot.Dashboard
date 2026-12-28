// Offscreen rows use content-visibility:auto. Their estimated heights can
// change over several frames as the browser lays out the new viewport.
export function jumpToLogEnd(el: HTMLElement, settled: () => void) {
  let frame = 0
  let stable = 0
  let remaining = 30
  function align() {
    const end = Math.max(0, el.scrollHeight - el.clientHeight)
    if (Math.abs(end - el.scrollTop) > 1) {
      el.scrollTo({ top: end, behavior: 'instant' })
      stable = 0
    } else {
      stable++
    }
    if (stable >= 3 || --remaining === 0) {
      settled()
      return
    }
    frame = requestAnimationFrame(align)
  }
  align()
  return () => cancelAnimationFrame(frame)
}

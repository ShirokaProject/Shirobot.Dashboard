import type { Directive } from 'vue'

/** Shared motion constants aligned with src/theme/motion.css */
export const MOTION_EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const MOTION_DURATION_ENTER = 220
export const MOTION_DURATION_EXIT = 160
export const MOTION_DURATION_SWAP = 180

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const EASE_OUT = MOTION_EASE_OUT

// A search can add or drop dozens of rows in one go; past a handful, moving them all is noise.
const BURST_LIMIT = 12
let burst = 0
function inBurst() {
  if (burst === 0) requestAnimationFrame(() => { burst = 0 })
  return ++burst > BURST_LIMIT
}

function collapse(el: Element, done: () => void, entering: boolean) {
  const node = el as HTMLElement
  // Rows that fill in while their page is still sliding in are part of that arrival; unfolding
  // them as well would put two motions on one moment.
  if (inBurst() || node.closest('.page-swapping')) return done()
  // The parent's gap would stay behind a row squeezed to nothing, so the row gives it back too.
  const gap = node.parentElement ? parseFloat(getComputedStyle(node.parentElement).rowGap) || 0 : 0
  // A margin of its own above the block folds away with it too, or it would snap at the end.
  const marginTop = getComputedStyle(node).marginTop
  const closed = { height: '0px', marginTop: '0px', marginBottom: `${-gap}px`, opacity: 0 }
  const open = { height: `${node.offsetHeight}px`, marginTop, marginBottom: '0px', opacity: 1 }
  const frames = reduceMotion()
    ? (entering ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }])
    : (entering ? [closed, open] : [open, closed])
  node.style.overflow = 'hidden'
  const animation = node.animate(frames, { duration: entering ? MOTION_DURATION_ENTER : MOTION_DURATION_EXIT, easing: EASE_OUT })
  const finish = () => {
    node.style.overflow = ''
    done()
  }
  animation.onfinish = finish
  animation.oncancel = finish
}

/**
 * Hooks for `<Transition>` / `<TransitionGroup :css="false">`: a row opens its own height as
 * it arrives and closes it as it leaves, so what sits below slides instead of jumping.
 * Height is animated on purpose: nothing else moves the following content with it.
 */
export const rowEnter = (el: Element, done: () => void) => collapse(el, done, true)
export const rowLeave = (el: Element, done: () => void) => collapse(el, done, false)

/**
 * `v-swap="key"`: when the key changes, the element's content settles in instead of
 * teleporting, so a detail pane that now shows something else reads as changed.
 * Enter only and short: the old content is already gone, and this fires on every list click.
 */
export const vSwap: Directive<HTMLElement, unknown> = {
  updated(el, binding) {
    if (binding.value === binding.oldValue) return
    // New content starts from its top, not from wherever the old one was scrolled to
    el.scrollTop = 0
    const frames = reduceMotion()
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }]
    for (const child of Array.from(el.children)) {
      const timing = { duration: MOTION_DURATION_SWAP, easing: EASE_OUT }
      // The selection highlight still marks an item of the old content. Hide it at once and forget that
      // item: the new content's selection, if it has one, gets it landing in place and fading in. Fading it
      // in here instead would flash it over the old item's spot, or leave it there when nothing is selected.
      if (child.classList.contains('sel-indicator')) {
        const state = indicators.get(el)
        const thumb = child as HTMLElement
        thumb.style.transition = 'none'
        thumb.style.opacity = '0'
        void thumb.offsetWidth
        thumb.style.transition = ''
        if (state) {
          state.placed = false
          state.target = null
          state.geometry = ''
        }
        continue
      }
      child.animate(frames, timing)
    }
  }
}

interface IndicatorState {
  thumb: HTMLElement
  observer: ResizeObserver
  target: HTMLElement | null
  placed: boolean
  /** The geometry last written to the thumb, so an unchanged layout leaves it untouched */
  geometry: string
}

const indicators = new WeakMap<HTMLElement, IndicatorState>()

/** Offset of `target` inside `root`, from layout boxes so a press scale in flight is ignored. */
function offsetWithin(target: HTMLElement, root: HTMLElement) {
  let x = 0
  let y = 0
  let node: HTMLElement | null = target
  while (node && node !== root) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return node === root ? { x, y } : null
}

/** Rows open and close by animating their height (see `collapse`); nothing else here does. */
const isUnfolding = (animation: Animation) => animation.playState === 'running' &&
  animation.effect instanceof KeyframeEffect && animation.effect.getKeyframes().some(frame => 'height' in frame)

const isClosing = (animation: Animation) =>
  (animation.effect as KeyframeEffect).getKeyframes().at(-1)?.height === '0px'

/** A row opening or closing around `target`: on it or an element between it and `root`. */
function unfoldingAround(target: HTMLElement, root: HTMLElement) {
  for (let node: HTMLElement | null = target; node && node !== root; node = node.parentElement) {
    const animation = node.getAnimations().find(isUnfolding)
    if (animation) return animation
  }
  return null
}

function leaving(item: HTMLElement, root: HTMLElement) {
  const animation = unfoldingAround(item, root)
  return animation !== null && isClosing(animation)
}

function placeIndicator(el: HTMLElement) {
  const state = indicators.get(el)
  if (!state) return
  const { thumb } = state
  // A re-render may have reordered the children; the thumb always stays first, under them.
  if (el.firstElementChild !== thumb) el.prepend(thumb)
  // The container itself may keep its size while its sections grow or shrink (a scrolling
  // pane, rows collapsing above the selection), so every section is watched as well.
  for (const child of Array.from(el.children)) {
    if (child !== thumb) state.observer.observe(child)
  }

  // A group nested inside this one has its own highlight; its selection is not ours.
  // A row on its way out keeps the class it had while it closes, so for a moment the old selection
  // and the new one are both marked; the one leaving is not the selection any more.
  const target = Array.from(el.querySelectorAll<HTMLElement>('.selected'))
    .find(item => item.closest('.has-indicator') === el && !leaving(item, el)) ?? null
  // Travel only from one live item to another. When the same item merely shifts (rows above
  // it opening or closing, a resize) the highlight stays glued to it, and when the old item
  // is gone (the list was swapped for another) it lands on the new one without crossing over.
  // Nor while rows are opening or closing: both ends are moving then, and a slide aimed at where the
  // new item is now would trail behind it; the highlight lands on it and follows it frame by frame.
  const travel = state.placed && target !== state.target && Boolean(state.target?.isConnected) &&
    !el.getAnimations({ subtree: true }).some(isUnfolding)
  if (target !== state.target) {
    if (state.target) state.observer.unobserve(state.target)
    if (target) state.observer.observe(target)
    state.target = target
  }
  const offset = target && target.offsetParent ? offsetWithin(target, el) : null
  if (!target || !offset) {
    thumb.style.opacity = '0'
    state.placed = false
    state.geometry = ''
    return
  }

  // A row still opening shows only part of itself. The highlight covers just that part, so it opens
  // with the row instead of standing over its neighbours at full size.
  let height = target.offsetHeight
  const unfolding = unfoldingAround(target, el)
  if (unfolding) {
    const row = (unfolding.effect as KeyframeEffect).target as HTMLElement
    const top = offsetWithin(target, row)?.y ?? 0
    height = Math.max(0, Math.min(height, row.offsetHeight - top))
    // Its size changes every frame; watch it, and settle once it stops.
    state.observer.observe(row)
    unfolding.finished.catch(() => {}).then(() => placeIndicator(el))
  }

  // The resize observer reports every newly observed element once, a frame after the click
  // that selected it. Rewriting the same geometry then, with transitions off, would cancel
  // the slide that just started; when nothing moved there is nothing to do.
  const geometry = `${offset.x},${offset.y},${target.offsetWidth},${height}`
  if (geometry === state.geometry) return
  state.geometry = geometry

  // Appearing from nowhere: land in place, then fade in, rather than fly in from the corner.
  if (!travel) thumb.style.transition = 'none'
  thumb.style.transform = `translate(${offset.x}px, ${offset.y}px)`
  thumb.style.width = `${target.offsetWidth}px`
  thumb.style.height = `${height}px`
  thumb.style.borderRadius = getComputedStyle(target).borderRadius
  if (!travel) {
    void thumb.offsetWidth
    thumb.style.transition = ''
  }
  state.placed = true
  thumb.style.opacity = '1'
}

/**
 * `v-indicator`: one shared highlight travels to whichever descendant has `.selected`,
 * instead of each item switching its own background on and off.
 * `v-indicator:toggle` is the segmented-control form: the group becomes the track.
 * Styles live in styles/m3.css (.has-indicator / .sel-indicator).
 */
export const vIndicator: Directive<HTMLElement, unknown, string, 'toggle'> = {
  mounted(el, binding) {
    const thumb = document.createElement('span')
    thumb.className = 'sel-indicator'
    thumb.setAttribute('aria-hidden', 'true')
    el.classList.add('has-indicator')
    if (binding.arg === 'toggle') el.classList.add('is-toggle')
    el.prepend(thumb)
    const observer = new ResizeObserver(() => placeIndicator(el))
    observer.observe(el)
    indicators.set(el, { thumb, observer, target: null, placed: false, geometry: '' })
    placeIndicator(el)
  },
  updated(el) {
    // Rows a re-render added or removed start opening or closing only after this hook; measured
    // now they would still be full size. A frame later they are moving, and the highlight can tell.
    requestAnimationFrame(() => placeIndicator(el))
  },
  unmounted(el) {
    const state = indicators.get(el)
    if (!state) return
    state.observer.disconnect()
    state.thumb.remove()
    indicators.delete(el)
  }
}

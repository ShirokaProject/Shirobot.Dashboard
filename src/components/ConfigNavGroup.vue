<template>
  <div ref="root" class="config-nav-group">
    <span ref="pill" class="config-nav-highlight" aria-hidden="true" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, onUpdated, ref } from 'vue'

const root = ref<HTMLElement>()
const pill = ref<HTMLElement>()
let selected: HTMLElement | null = null
let covered: HTMLElement | undefined
let observer: ResizeObserver
let frame = 0
let slide: Animation | undefined

function emphasize(button?: HTMLElement) {
  if (button === covered) return
  covered?.removeAttribute('data-covered')
  covered = button
  covered?.setAttribute('data-covered', '')
}

// Keep the actual selection immediate while the visual emphasis follows the pill.
function follow() {
  const rect = pill.value!.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const buttons = root.value!.querySelectorAll<HTMLElement>(':scope > button')
  emphasize(Array.from(buttons).find(button => {
    const box = button.getBoundingClientRect()
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
  }))
  if (slide?.playState === 'running') frame = requestAnimationFrame(follow)
  else settle()
}

function settle() {
  cancelAnimationFrame(frame)
  slide?.cancel()
  slide = undefined
  emphasize(selected ?? undefined)
  selected?.setAttribute('data-settled', '')
}

function sync(resized = false) {
  const thumb = pill.value!
  const next = root.value!.querySelector<HTMLElement>(':scope > button:is([aria-selected="true"], [aria-current="true"])')
  if (next === selected && !resized) return
  const previous = selected
  const from = getComputedStyle(thumb).transform
  previous?.removeAttribute('data-settled')
  selected = next
  thumb.classList.toggle('visible', !!next)
  if (next) {
    thumb.style.width = next.offsetWidth + 'px'
    thumb.style.height = next.offsetHeight + 'px'
    thumb.style.transform = `translate(${next.offsetLeft}px, ${next.offsetTop}px)`
  }
  if (resized || !previous || !next || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    settle()
    return
  }
  cancelAnimationFrame(frame)
  slide?.cancel()
  slide = thumb.animate([{ transform: from }, { transform: thumb.style.transform }],
    { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)' })
  frame = requestAnimationFrame(follow)
}

onMounted(() => {
  sync()
  observer = new ResizeObserver(() => sync(true))
  observer.observe(root.value!)
})
onUpdated(() => sync())
onBeforeUnmount(() => {
  observer.disconnect()
  cancelAnimationFrame(frame)
  slide?.cancel()
})
</script>

<style scoped>
.config-nav-group {
  position: relative;
  isolation: isolate;
}

.config-nav-highlight {
  position: absolute;
  inset: 0 auto auto 0;
  z-index: -1;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--nav-highlight-bg, var(--md-sys-color-secondary-container));
  box-shadow: var(--nav-highlight-shadow, none);
  pointer-events: none;
  opacity: 0;
  clip-path: inset(3% 6% round 100px);
}

.config-nav-highlight.visible {
  opacity: 1;
  clip-path: inset(0 round 100px);
}

@media (prefers-reduced-motion: no-preference) {
  .config-nav-highlight {
    transition: opacity 180ms ease, clip-path 220ms var(--app-ease-out);
  }
}

.config-nav-group > :slotted(button[data-covered]) {
  color: var(--nav-highlight-text, var(--md-sys-color-on-secondary-container));
}

.config-nav-group > :slotted(button[data-settled]) {
  text-shadow: 0.25px 0 currentColor;
}
</style>

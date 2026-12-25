<template>
  <Transition
    :name="name"
    mode="out-in"
    @before-enter="resetScroll"
  >
    <keep-alive :max="8">
      <component :is="component" :key="transitionKey" class="page-route-view" />
    </keep-alive>
  </Transition>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

/**
 * Clean M3 fade-through page transition (out-in) so pages with different height models
 * (scrolling Overview vs viewport-locked Hubs) never overlap or jump during swaps.
 * keep-alive caches visited routes so switching tabs preserves state instantaneously.
 */
export type PageTransitionName = 'page-fade' | 'page-down' | 'page-up'

withDefaults(defineProps<{
  component: Component
  transitionKey: string
  name?: PageTransitionName
}>(), {
  name: 'page-fade'
})

function resetScroll(el: Element) {
  const scroller = el.closest('.md3-content-area')
  if (scroller) scroller.scrollTop = 0
}
</script>

<style scoped>
:global(.page-route-view) {
  display: block;
  width: 100%;
  min-width: 0;
  opacity: 1;
}

/*
 * Fast, calm out-in crossfade: leaving page fades cleanly before the arriving page settles in.
 * Eliminates layout shift, scrollbar flicker, and overlapping absolute-positioned frames.
 */
:global(.page-fade-leave-active),
:global(.page-down-leave-active),
:global(.page-up-leave-active) {
  pointer-events: none;
  will-change: opacity;
  transition: opacity 120ms var(--app-ease-out);
}

:global(.page-fade-enter-active),
:global(.page-down-enter-active),
:global(.page-up-enter-active) {
  will-change: opacity, transform;
  transition:
    opacity 180ms var(--app-ease-out),
    transform 180ms var(--app-ease-out);
}

:global(.page-fade-leave-to),
:global(.page-fade-enter-from),
:global(.page-down-leave-to),
:global(.page-down-enter-from),
:global(.page-up-leave-to),
:global(.page-up-enter-from) {
  opacity: 0;
}

:global(.page-down-enter-from) { transform: translateY(6px); }
:global(.page-up-enter-from) { transform: translateY(-6px); }

@media (prefers-reduced-motion: reduce) {
  :global(.page-fade-leave-active),
  :global(.page-down-leave-active),
  :global(.page-up-leave-active),
  :global(.page-fade-enter-active),
  :global(.page-down-enter-active),
  :global(.page-up-enter-active) {
    transition-duration: 0.01ms;
  }

  :global(.page-down-enter-from),
  :global(.page-up-enter-from) {
    transform: none;
  }
}
</style>

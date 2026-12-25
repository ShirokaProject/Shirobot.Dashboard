<template>
  <section class="hub-side-card" :aria-label="ariaLabel || title">
    <header class="side-card-head">
      <span class="side-card-title">
        <span class="side-card-icon" aria-hidden="true"><MdIcon :name="icon" /></span>
        <h3>{{ title }}</h3>
      </span>
      <slot name="action" />
    </header>
    <div class="side-card-body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import MdIcon from '../MdIcon.vue'

defineProps<{
  title: string
  icon: string
  ariaLabel?: string
}>()
</script>

<style scoped>
.hub-side-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .hub-side-card {
  border-color: transparent;
}

.side-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  min-height: 44px;
  padding: var(--md-space-2) var(--md-space-4);
  border-bottom: 1px solid var(--app-card-outline);
}

.side-card-title {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.side-card-icon {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 15px;
}

.side-card-title h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-size: 14px;
  font-weight: 600;
}

.side-card-body {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
  padding: var(--md-space-3) var(--md-space-4);
}
</style>

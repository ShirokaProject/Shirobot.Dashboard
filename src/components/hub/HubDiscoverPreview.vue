<template>
  <section class="discover-preview-card" :aria-label="title">
    <header class="discover-preview-head">
      <span class="discover-preview-title">
        <span class="discover-preview-icon" aria-hidden="true"><MdIcon name="download" /></span>
        <h3>{{ title }}</h3>
        <span v-if="countText" class="discover-preview-count mono">{{ countText }}</span>
      </span>
      <button type="button" class="md-button text compact discover-preview-link" @click="emit('viewAll')">
        <span>{{ actionLabel }}</span>
      </button>
    </header>
    <div class="discover-preview-body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import MdIcon from '../MdIcon.vue'

withDefaults(defineProps<{
  title: string
  countText?: string
  actionLabel?: string
}>(), {
  countText: '',
  actionLabel: '查看全部市场'
})

const emit = defineEmits<{ viewAll: [] }>()
</script>

<style scoped>
.discover-preview-card {
  container-type: inline-size;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .discover-preview-card {
  border-color: transparent;
}

.discover-preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-3);
  min-height: 48px;
  padding: var(--md-space-3) var(--md-space-5);
  border-bottom: 1px solid var(--app-card-outline);
}

.discover-preview-title {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.discover-preview-icon {
  width: 26px;
  height: 26px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 16px;
}

.discover-preview-title h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-size: 15px;
  font-weight: 600;
}

.discover-preview-count {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-variant-numeric: tabular-nums;
}

.discover-preview-body {
  padding: var(--md-space-4) var(--md-space-5);
}

.discover-preview-link {
  height: 30px;
  padding: 0 var(--md-space-3);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-medium);
}

@media (hover: hover) and (pointer: fine) {
  .discover-preview-link:hover {
    color: var(--md-sys-color-on-surface);
  }
}
</style>

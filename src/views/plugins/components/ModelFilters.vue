<template>
  <section class="model-filters" aria-label="适用 Model">
    <h3>适用 Model</h3>
    <ul>
      <li v-for="filter in filters" :key="filter.id">
        <button
          type="button"
          :aria-pressed="modelValue === filter.id"
          :title="filter.description"
          @click="emit('update:modelValue', filter.id)"
        >
          <MdIcon :name="filter.id === 'general' ? 'extension' : filter.id.startsWith('model:') ? 'deployed_code' : 'folder'" />
          <span>{{ filter.label }}</span>
          <small>{{ filter.count }}</small>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import MdIcon from '../../../components/MdIcon.vue'
import type { PluginModelFilter } from '../../../features/plugins/marketCatalog'

defineProps<{ filters: PluginModelFilter[]; modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<style scoped>
.model-filters {
  margin-top: var(--md-space-6);
}

h3 {
  margin: var(--md-space-2) var(--md-space-3);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-medium);
}

ul {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

button {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: var(--md-space-3);
  padding: var(--md-space-2) var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-large);
  text-align: left;
  cursor: pointer;
}

button:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
}

button[aria-pressed='true'] {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

button:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.md-icon {
  font-size: 20px;
}

button span {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

small {
  font: var(--md-sys-typescale-label-medium);
  color: var(--md-sys-color-on-surface-variant);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1023px) {
  ul {
    flex-direction: row;
    flex-wrap: wrap;
  }

  button {
    width: auto;
  }
}
</style>

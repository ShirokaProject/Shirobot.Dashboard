<template>
  <span class="scope-line">
    <span class="scope-label">{{ scope.label }}</span>
    <span v-if="!scope.platforms.length">{{ scope.hint ? '通用' : scope.text }}</span>
    <span v-for="platform in scope.platforms" :key="platform.id" class="platform">
      <MdIcon :name="platform.icon" />
      <span>{{ platform.label }}</span>
    </span>
    <span v-if="scope.hint" class="scope-hint" :title="scope.hintTitle">{{ scope.hint }}</span>
    <slot />
  </span>
</template>

<script setup lang="ts">
import MdIcon from './MdIcon.vue'
import type { PlatformScope } from '../features/platforms'

defineProps<{ scope: PlatformScope }>()
</script>

<style scoped>
.scope-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px var(--md-space-3);
  margin-top: var(--md-space-1);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-body-small);
}

.scope-label {
  color: var(--app-text-muted);
}

.platform {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-1);
  min-width: 0;
  overflow-wrap: anywhere;
}

.platform .md-icon {
  font-size: 16px;
}

.platform span {
  text-box: trim-both cap alphabetic;
}

.scope-hint {
  display: inline-flex;
  align-items: center;
  padding: 0 var(--md-space-2);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-small);
}

@container (max-width: 340px) {
  .scope-line {
    column-gap: var(--md-space-2);
  }
}
</style>

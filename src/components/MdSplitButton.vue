<template>
  <div ref="rootRef" class="md-split-btn" :class="[variant, size, { open }]">
    <div class="split-pair">
      <button
        type="button"
        class="split-leading"
        :disabled="disabled"
        :title="title"
        @click.stop="onPrimaryClick"
      >
        <MdIcon v-if="icon" :name="icon" class="split-icon" />
        <span class="split-label">{{ label }}</span>
      </button>

      <button
        type="button"
        class="split-trailing"
        :disabled="disabled || !items.length"
        :aria-expanded="open"
        aria-haspopup="menu"
        :aria-label="menuLabel || `${label} 更多操作`"
        @click.stop="toggleMenu"
      >
        <MdIcon name="expand_more" class="split-chevron" :class="{ open }" />
      </button>
    </div>

    <Transition name="split-menu-pop">
      <div
        v-if="open"
        class="split-menu"
        role="menu"
        :aria-label="menuLabel || `${label} 菜单`"
        @click.stop
      >
        <template v-for="(item, idx) in items" :key="item.key">
          <div v-if="item.dividerBefore && idx > 0" class="split-menu-divider" role="separator" />
          <button
            type="button"
            role="menuitem"
            class="split-menu-item"
            :class="{ danger: item.danger }"
            :disabled="item.disabled"
            @click="selectItem(item)"
          >
            <MdIcon v-if="item.icon" :name="item.icon" class="split-menu-icon" />
            <span class="split-menu-text">
              <strong>{{ item.label }}</strong>
              <small v-if="item.hint">{{ item.hint }}</small>
            </span>
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import MdIcon from './MdIcon.vue'

export interface SplitMenuItem {
  key: string
  label: string
  icon?: string
  hint?: string
  danger?: boolean
  disabled?: boolean
  dividerBefore?: boolean
}

const props = withDefaults(defineProps<{
  label: string
  icon?: string
  title?: string
  menuLabel?: string
  items: SplitMenuItem[]
  variant?: 'tonal' | 'filled' | 'outlined'
  size?: 'default' | 'compact'
  disabled?: boolean
}>(), {
  icon: '',
  title: '',
  menuLabel: '',
  variant: 'tonal',
  size: 'compact',
  disabled: false
})

const emit = defineEmits<{
  primary: []
  select: [key: string]
}>()

const rootRef = ref<HTMLElement | null>(null)
const open = ref(false)

function onPrimaryClick() {
  open.value = false
  emit('primary')
}

function toggleMenu() {
  if (props.disabled || !props.items.length) return
  open.value = !open.value
}

function selectItem(item: SplitMenuItem) {
  if (item.disabled) return
  open.value = false
  emit('select', item.key)
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (rootRef.value && target && !rootRef.value.contains(target)) {
    open.value = false
  }
}

function onDocumentKeyDown(event: KeyboardEvent) {
  if (open.value && event.key === 'Escape') {
    open.value = false
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeyDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeyDown)
})
</script>

<style scoped>
/*
 * Material Design 3 Expressive Split Button (m3.material.io/components/split-button):
 * - Two connected halves separated by a 2dp seam
 * - Outer corners full pill, inner seam corners 4dp at rest
 * - Trailing button morphs to a full circle and rotates its chevron 180° when open
 * - Menu aligns to the trailing edge, 4dp below the split button
 */
.md-split-btn {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
}

.split-pair {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.split-leading,
.split-trailing {
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  cursor: pointer;
  font: var(--md-sys-typescale-label-large);
  font-weight: 500;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard),
    border-radius var(--md-sys-motion-duration-medium1) var(--md-sys-motion-easing-emphasized),
    box-shadow var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.md-split-btn.compact .split-leading,
.md-split-btn.compact .split-trailing {
  height: 32px;
  font: var(--md-sys-typescale-label-medium);
  font-weight: 500;
}

.split-leading {
  gap: 6px;
  padding: 0 var(--md-space-3) 0 var(--md-space-4);
  border-radius: var(--md-sys-shape-corner-full) var(--md-sys-shape-corner-extra-small) var(--md-sys-shape-corner-extra-small) var(--md-sys-shape-corner-full);
}

.md-split-btn.compact .split-leading {
  padding: 0 10px 0 var(--md-space-3);
}

.split-trailing {
  width: 34px;
  padding: 0 2px 0 0;
  border-radius: var(--md-sys-shape-corner-extra-small) var(--md-sys-shape-corner-full) var(--md-sys-shape-corner-full) var(--md-sys-shape-corner-extra-small);
}

.md-split-btn.compact .split-trailing {
  width: 30px;
}

/* M3 Expressive press morph */
.split-leading:active:not(:disabled) {
  transform: scale(0.97);
  border-top-right-radius: var(--md-sys-shape-corner-medium);
  border-bottom-right-radius: var(--md-sys-shape-corner-medium);
}

.split-trailing:active:not(:disabled) {
  transform: scale(0.95);
  border-top-left-radius: var(--md-sys-shape-corner-medium);
  border-bottom-left-radius: var(--md-sys-shape-corner-medium);
}

/* M3 Expressive open state: trailing half morphs into a full circle */
.md-split-btn.open .split-trailing {
  padding: 0;
  border-radius: var(--md-sys-shape-corner-full);
}

.split-icon {
  font-size: 16px;
}

.split-chevron {
  font-size: 18px;
  transition: transform var(--md-sys-motion-duration-medium1) var(--md-sys-motion-easing-emphasized);
}

.split-chevron.open {
  transform: rotate(180deg);
}

/* Variant: tonal (default M3 Expressive split button) */
.md-split-btn.tonal .split-leading,
.md-split-btn.tonal .split-trailing {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

@media (hover: hover) and (pointer: fine) {
  .md-split-btn.tonal .split-leading:hover:not(:disabled),
  .md-split-btn.tonal .split-trailing:hover:not(:disabled) {
    background: color-mix(in srgb, var(--md-sys-color-on-secondary-container) var(--md-sys-state-hover-opacity), var(--md-sys-color-secondary-container));
  }
}

.md-split-btn.tonal.open .split-trailing {
  background: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
}

/* Variant: filled */
.md-split-btn.filled .split-leading,
.md-split-btn.filled .split-trailing {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  box-shadow: var(--md-sys-elevation-soft);
}

@media (hover: hover) and (pointer: fine) {
  .md-split-btn.filled .split-leading:hover:not(:disabled),
  .md-split-btn.filled .split-trailing:hover:not(:disabled) {
    background: color-mix(in srgb, var(--md-sys-color-on-primary) var(--md-sys-state-hover-opacity), var(--md-sys-color-primary));
  }
}

/* Variant: outlined — authentic flat M3 outlined split button */
.md-split-btn.outlined .split-leading,
.md-split-btn.outlined .split-trailing {
  border: 1px solid var(--md-sys-color-outline-variant);
  background: transparent;
  color: var(--md-sys-color-on-surface);
}

@media (hover: hover) and (pointer: fine) {
  .md-split-btn.outlined .split-leading:hover:not(:disabled),
  .md-split-btn.outlined .split-trailing:hover:not(:disabled) {
    border-color: var(--md-sys-color-outline);
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  }
}

.md-split-btn.outlined.open .split-trailing {
  border-color: transparent;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

.split-leading:disabled,
.split-trailing:disabled {
  cursor: default;
  opacity: 0.45;
  box-shadow: none;
}

.split-leading:focus-visible,
.split-trailing:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

/* M3 Menu surface aligned to trailing edge, 4dp below */
.split-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 40;
  min-width: 196px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--md-space-2);
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--app-card);
  box-shadow: var(--md-sys-elevation-dialog);
  transform-origin: top right;
}

.split-menu-divider {
  height: 1px;
  margin: var(--md-space-1) var(--md-space-2);
  background: var(--app-card-outline);
}

.split-menu-item {
  width: 100%;
  min-height: 38px;
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
  padding: var(--md-space-2) var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: transparent;
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  text-align: left;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .split-menu-item:hover:not(:disabled) {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  }
}

.split-menu-item.danger {
  color: var(--md-sys-color-error);
}

@media (hover: hover) and (pointer: fine) {
  .split-menu-item.danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--md-sys-color-error) var(--md-sys-state-hover-opacity), transparent);
  }
}

.split-menu-item:disabled {
  cursor: default;
  opacity: 0.45;
}

.split-menu-icon {
  font-size: 18px;
  flex: 0 0 auto;
  opacity: 0.85;
}

.split-menu-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.split-menu-text strong {
  font: var(--md-sys-typescale-label-large);
  font-size: 13px;
  font-weight: 500;
}

.split-menu-text small {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  font-size: 11px;
}

.split-menu-pop-enter-active,
.split-menu-pop-leave-active {
  transition:
    opacity var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-emphasized),
    transform var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-emphasized);
}

.split-menu-pop-enter-from,
.split-menu-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .split-leading:active:not(:disabled),
  .split-trailing:active:not(:disabled) {
    transform: none;
  }

  .split-chevron {
    transition: none;
  }
}
</style>

<template>
  <div ref="controlsRoot" class="top-actions" @keydown.esc="closeAppearancePanel" :class="{ 'in-drawer': placement === 'bottom-left', 'with-label': showLabel }">
    <div class="expand-control">
      <button
        type="button"
        class="top-action-icon appearance-action"
        :class="[activeColor, activeMode, { 'has-label': showLabel }]"
        aria-label="切换外观"
        title="切换外观"
        :aria-expanded="appearancePanelOpen"
        aria-controls="dashboard-appearance-panel"
        @click="toggleAppearancePanel"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 3a9 9 0 0 0 0 18h1.2a1.8 1.8 0 0 0 1.27-3.07 1.2 1.2 0 0 1 .85-2.05H17a4 4 0 0 0 4-4C21 7 17 3 12 3Z" />
          <circle cx="7.5" cy="10" r="1.2" />
          <circle cx="10.5" cy="7.2" r="1.2" />
          <circle cx="14.2" cy="7.6" r="1.2" />
          <circle cx="16.4" cy="10.8" r="1.2" />
        </svg>
        <span v-if="showLabel" class="appearance-trigger-label">外观</span>
      </button>

      <Transition name="expand-panel-fade">
        <div
          v-if="appearancePanelOpen"
          id="dashboard-appearance-panel"
          class="expand-panel appearance-panel"
          :class="{ 'is-bottom-left': placement === 'bottom-left' }"
          @mouseleave="restoreAppearance"
        >
          <section class="appearance-section">
            <div class="appearance-section-head">
              <span>外观模式</span>
            </div>
            <ThemeModeSwitch />
          </section>
          <section v-if="themes.length > 1" class="appearance-section">
            <div class="appearance-section-head">
              <span>主题色</span>
            </div>
            <div class="theme-grid">
              <button
                v-for="theme in themes"
                :key="theme.key"
                type="button"
                class="theme-option"
                :aria-pressed="activeColor === theme.key"
                :class="[{ active: activeColor === theme.key }, theme.key]"
                @pointerenter="previewColor(theme.key)"
                @focus="previewColor(theme.key)"
                @click="setColor(theme.key)"
              >
                <span class="theme-swatch" aria-hidden="true"></span>
                <span>{{ theme.label }}</span>
              </button>
            </div>
          </section>
          <router-link class="appearance-more" :to="{ path: '/config', query: { group: 'appearance' } }" @click="closeAppearancePanel">
            更多外观与字体设置 →
          </router-link>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import ThemeModeSwitch from './ThemeModeSwitch.vue'
import {
  activeColorMode,
  activeColorTheme,
  applyColorTheme,
  colorThemes,
  commitColorTheme,
  type ColorThemeKey
} from '../../theme'

withDefaults(defineProps<{
  placement?: 'top-right' | 'bottom-left'
  showLabel?: boolean
}>(), {
  placement: 'top-right',
  showLabel: false
})

const themes = colorThemes
const activeMode = activeColorMode
const activeColor = activeColorTheme
const appearancePanelOpen = ref(false)
const controlsRoot = ref<HTMLElement | null>(null)

function previewColor(color: ColorThemeKey) {
  applyColorTheme(color)
}

function restoreAppearance() {
  applyColorTheme(activeColor.value)
}

function setColor(color: ColorThemeKey) {
  commitColorTheme(color)
}

function closeAppearancePanel() {
  appearancePanelOpen.value = false
  restoreAppearance()
}

function toggleAppearancePanel() {
  appearancePanelOpen.value = !appearancePanelOpen.value
  if (!appearancePanelOpen.value) restoreAppearance()
}

function handleOutsidePointerDown(event: PointerEvent) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (controlsRoot.value?.contains(target)) return

  if (appearancePanelOpen.value) closeAppearancePanel()
}

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointerDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsidePointerDown)
})
</script>

<style scoped>
.top-actions {
  display: flex;
  align-items: center;
  gap: var(--md-space-3);
}

.expand-control {
  position: relative;
}

.top-action-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard);
}

.top-action-icon:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant) var(--md-sys-state-hover-opacity), transparent);
}

.top-action-icon:active {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant) var(--md-sys-state-pressed-opacity), transparent);
}

.top-action-icon svg {
  width: 21px;
  height: 21px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}


.top-action-icon.has-label {
  width: 100%;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: var(--md-space-3);
  padding: 0 var(--md-space-4);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  font: var(--md-sys-typescale-label-large);
  font-weight: 500;
}

.appearance-trigger-label {
  color: inherit;
  white-space: nowrap;
}

.top-action-icon[aria-expanded="true"] {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.top-action-icon.has-label::after {
  content: '';
  width: 7px;
  height: 7px;
  margin-left: auto;
  margin-right: 4px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: translateY(2px) rotate(225deg);
  transition: transform 160ms var(--app-ease-out);
}

.top-action-icon.has-label[aria-expanded="true"]::after {
  transform: translateY(-2px) rotate(45deg);
}

.top-actions.in-drawer {
  width: 100%;
}

.top-actions.in-drawer .expand-control {
  width: 100%;
}

.top-actions.in-drawer:not(.with-label) .top-action-icon {
  margin-inline: auto;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
}

.expand-panel {
  position: absolute;
  z-index: 20;
  top: calc(100% + var(--md-space-3));
  right: 0;
  display: flex;
  align-items: stretch;
  gap: var(--md-space-3);
  padding: var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--app-card);
  box-shadow: var(--md-sys-elevation-popover);
  transform-origin: top right;
}

.expand-panel.is-bottom-left {
  top: auto;
  right: auto;
  bottom: calc(100% + var(--md-space-2));
  left: 0;
  z-index: 60;
  transform-origin: bottom left;
}

.expand-panel-fade-enter-active,
.expand-panel-fade-leave-active {
  transition:
    opacity 160ms ease,
    transform 160ms ease,
    filter 160ms ease;
}

.expand-panel-fade-enter-from,
.expand-panel-fade-leave-to {
  opacity: 0;
  filter: blur(2px);
  transform: translateY(-6px) scale(0.98);
}

.is-bottom-left.expand-panel-fade-enter-from,
.is-bottom-left.expand-panel-fade-leave-to {
  transform: translateY(6px) scale(0.98);
}

.expand-panel-fade-enter-to,
.expand-panel-fade-leave-from {
  opacity: 1;
  filter: blur(0);
  transform: translateY(0) scale(1);
}

.appearance-panel {
  width: min(82vw, 360px);
  padding: var(--md-space-5) var(--md-space-5) var(--md-space-3);
  flex-direction: column;
  gap: var(--md-space-4);
}

.appearance-section {
  display: grid;
  gap: var(--md-space-2);
}

.appearance-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--md-space-1);
}

.appearance-section-head span {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
}

.appearance-section-head small {
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-body-small);
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--md-space-2);
}

.theme-option {
  min-width: 0;
  min-height: 50px;
  display: grid;
  align-items: center;
  gap: var(--md-space-2);
  border: 1px solid transparent;
  border-radius: var(--md-sys-shape-corner-large);
  padding: var(--md-space-2) var(--md-space-3);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-large);
  transition: background var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard);
  text-align: left;
}

.theme-option {
  grid-template-columns: 24px minmax(0, 1fr);
}

.theme-option:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), var(--app-inset));
}

.theme-option.active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  border-color: var(--md-sys-color-outline);
}

.theme-swatch {
  width: 24px;
  height: 24px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-primary);
}

.theme-option.paper .theme-swatch {
  background: var(--app-swatch-paper);
}

.theme-option.chrome .theme-swatch {
  background: var(--app-swatch-chrome);
}

.appearance-more {
  align-self: flex-end;
  padding: var(--md-space-2) var(--md-space-1);
  margin-top: -4px;
  color: var(--app-action-text);
  font: var(--md-sys-typescale-label-medium);
  text-align: right;
  text-decoration: none;
}

.appearance-more:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* Align the popover with the drawer items, even when the rail is collapsed. */
.in-drawer .appearance-panel {
  width: 224px;
  max-height: calc(100dvh - 84px);
  overflow-y: auto;
  padding: var(--md-space-4) var(--md-space-3) var(--md-space-2);
  gap: var(--md-space-3);
  box-shadow: var(--md-sys-elevation-soft);
  border: 1px solid var(--app-card-outline);
}

.in-drawer .appearance-section-head span {
  font: var(--md-sys-typescale-label-medium);
  color: var(--app-text-muted);
}

.in-drawer .theme-option {
  min-height: 40px;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 6px;
  padding: var(--md-space-2);
  border-radius: var(--md-sys-shape-corner-medium);
  font: var(--md-sys-typescale-label-medium);
}

.in-drawer .theme-option.active {
  border-color: transparent;
}

.in-drawer .theme-swatch {
  width: 16px;
  height: 16px;
}

.in-drawer .appearance-more {
  align-self: center;
  color: var(--md-sys-color-on-surface-variant);
}

@media (max-width: 599px) {
  .appearance-panel {
    position: fixed;
    top: calc(64px + env(safe-area-inset-top, 0px));
    right: var(--md-space-4);
    left: var(--md-space-4);
    width: auto;
    max-height: calc(100dvh - 152px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
    overflow-y: auto;
  }


}
</style>

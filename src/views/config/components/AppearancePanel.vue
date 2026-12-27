<template>
  <div class="appearance-settings">
    <section class="setting-block">
      <header class="setting-head">
        <h3>主题色</h3>
        <p>控制页面的整体色阶、卡片层次与交互强调色。</p>
      </header>
      <div class="theme-cards" role="radiogroup" aria-label="主题色">
        <button
          v-for="theme in colorThemes"
          :key="theme.key"
          type="button"
          role="radio"
          class="option-card"
          :class="[{ selected: activeColorTheme === theme.key }, theme.key]"
          :aria-checked="activeColorTheme === theme.key"
          @click="commitColorTheme(theme.key)"
        >
          <span class="swatch" aria-hidden="true"></span>
          <span class="option-text">
            <strong>{{ theme.label }}</strong>
            <small>{{ theme.description }}</small>
          </span>
          <MdIcon v-if="activeColorTheme === theme.key" name="check_circle" class="option-check" />
        </button>
      </div>
    </section>

    <section class="setting-block">
      <header class="setting-head">
        <h3>明暗模式</h3>
        <p>切换浅色、深色，或自动跟随系统外观设置。</p>
      </header>
      <LayoutGroup id="appearance-color-mode">
        <div class="mode-group" role="radiogroup" aria-label="明暗模式">
          <button
            v-for="mode in colorModes"
            :key="mode.key"
            type="button"
            role="radio"
            class="mode-segment"
            :class="{ selected: activeColorMode === mode.key }"
            :aria-checked="activeColorMode === mode.key"
            @click="commitColorMode(mode.key)"
          >
            <motion.span
              v-if="activeColorMode === mode.key"
              layout-id="appearance-mode-thumb"
              class="mode-segment-thumb"
              :transition="SPRING_PILL"
              aria-hidden="true"
            />
            <span class="mode-segment-inner">
              <MdIcon v-if="activeColorMode === mode.key" name="check" class="segment-check" />
              <span>{{ mode.label }}</span>
            </span>
          </button>
        </div>
      </LayoutGroup>
    </section>

    <section class="setting-block">
      <header class="setting-head">
        <h3>字体</h3>
        <p>选择全局界面字体，切换后立即生效并保存在当前浏览器。</p>
      </header>
      <div class="font-cards" role="radiogroup" aria-label="界面字体">
        <button
          v-for="font in fontFamilies"
          :key="font.key"
          type="button"
          role="radio"
          class="option-card font-card"
          :class="{ selected: activeFontFamily === font.key }"
          :aria-checked="activeFontFamily === font.key"
          @click="commitFontFamily(font.key)"
        >
          <span class="font-preview" :class="font.key" aria-hidden="true">Aa</span>
          <span class="option-text">
            <strong>{{ font.label }}</strong>
            <small>{{ font.description }}</small>
          </span>
          <MdIcon v-if="activeFontFamily === font.key" name="check_circle" class="option-check" />
        </button>
      </div>
    </section>

    <section class="setting-block">
      <header class="setting-head">
        <h3>访问与连接</h3>
        <p>控制演示入口与多后端切换能力，仅保存在当前浏览器，立即生效。</p>
      </header>
      <div class="pref-list">
        <div class="pref-row">
          <span class="pref-icon" aria-hidden="true"><MdIcon name="code" /></span>
          <div class="pref-text">
            <strong>允许通过 <code class="mono">#demo</code> 进入演示页面</strong>
            <small>
              <template v-if="DEMO_ENABLED">
                开启后在登录页附加 <code class="mono">#demo</code> 可显示「进入演示模式」入口；关闭后将隐藏演示入口。
              </template>
              <template v-else>
                当前生产构建未包含演示数据模块，无法开启。
              </template>
            </small>
          </div>
          <el-switch
            :model-value="dashboardPrefs.allowDemoHash"
            :disabled="!DEMO_ENABLED"
            aria-label="允许通过 #demo 进入演示页面"
            @change="(value: string | number | boolean) => setAllowDemoHash(Boolean(value))"
          />
        </div>

        <div class="pref-row">
          <span class="pref-icon" aria-hidden="true"><MdIcon name="deployed_code" /></span>
          <div class="pref-text">
            <strong>允许添加多个后端</strong>
            <small>
              开启后登录页左侧会显示后端列表与「添加后端」入口，顶栏同步显示快捷切换菜单。
              <router-link v-if="dashboardPrefs.allowMultiBackend" class="pref-link" :to="{ name: 'Login', query: { switch: '' } }">
                前往登录页管理
              </router-link>
            </small>
          </div>
          <el-switch
            :model-value="dashboardPrefs.allowMultiBackend"
            aria-label="允许添加多个后端"
            @change="(value: string | number | boolean) => setAllowMultiBackend(Boolean(value))"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { LayoutGroup, motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import { SPRING_PILL } from '../../../features/motionPresets'
import { DEMO_ENABLED } from '../../../auth/session'
import { dashboardPrefs, setAllowDemoHash, setAllowMultiBackend } from '../../../features/dashboardPrefs'
import {
  activeColorMode,
  activeColorTheme,
  activeFontFamily,
  colorModes,
  colorThemes,
  commitColorMode,
  commitColorTheme,
  commitFontFamily,
  fontFamilies
} from '../../../theme'
</script>

<style scoped>
.appearance-settings {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-5);
}

.setting-block {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
}

.setting-block + .setting-block {
  padding-top: var(--md-space-4);
  border-top: 1px solid var(--md-sys-color-outline-variant);
}

.setting-head h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-medium);
  font-weight: 600;
}

.setting-head p {
  margin: 2px 0 0;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
}

.theme-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--md-space-3);
}

.font-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--md-space-3);
}

.option-card {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--md-space-3);
  padding: var(--md-space-3) var(--md-space-4);
  border: 0;
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  text-align: left;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.option-card:hover {
  background: var(--md-sys-color-surface-container);
}

.option-card:active {
  transform: scale(0.985);
}

.option-card.selected {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

.swatch {
  width: 36px;
  height: 36px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-primary);
}

.option-card.paper .swatch {
  background: var(--app-swatch-paper);
}

.option-card.chrome .swatch {
  background: var(--app-swatch-chrome);
}

.font-preview {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-surface-container-high);
  color: var(--md-sys-color-on-surface);
  font-size: 16px;
  font-weight: 600;
}

.font-preview.source-han {
  font-family: 'SourceHanSansSC', 'Segoe UI', system-ui, sans-serif;
}

.font-preview.maple {
  font-family: 'MapleMonoNormal', ui-monospace, monospace;
}

.font-preview.system {
  font-family: system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei UI', sans-serif;
}

.option-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.option-text strong {
  font: var(--md-sys-typescale-title-small);
  font-weight: 600;
}

.option-text small {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
}

.option-card.selected .option-text small {
  color: var(--md-sys-color-on-secondary-container);
  opacity: 0.82;
}

.option-check {
  color: var(--app-accent);
  font-size: 20px;
}

/* Recessed segmented tray with a single motion-v gliding thumb */
.mode-group {
  display: inline-flex;
  align-self: flex-start;
  padding: 3px;
  gap: 2px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-high);
}

.mode-segment {
  position: relative;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 var(--md-space-4);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-large);
  transition:
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.mode-segment:active {
  transform: scale(0.97);
}

.mode-segment.selected {
  color: var(--md-sys-color-on-surface);
  font-weight: 600;
}

.mode-segment-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-bright);
  box-shadow: var(--md-sys-elevation-soft);
  pointer-events: none;
}

.mode-segment-inner {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-1);
}

.segment-check {
  font-size: 16px;
}

@media (prefers-reduced-motion: reduce) {
  .mode-segment:active {
    transform: none;
  }
}

/* M3 Expressive segmented preference rows (2dp seams, 16dp outer / 4dp inner) */
.pref-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pref-row {
  display: flex;
  align-items: center;
  gap: var(--md-space-3);
  padding: var(--md-space-3) var(--md-space-4);
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--app-inset);
}

.pref-row:first-child {
  border-top-left-radius: var(--md-sys-shape-corner-large);
  border-top-right-radius: var(--md-sys-shape-corner-large);
}

.pref-row:last-child {
  border-bottom-left-radius: var(--md-sys-shape-corner-large);
  border-bottom-right-radius: var(--md-sys-shape-corner-large);
}

.pref-icon {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-surface-container-high);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 18px;
}

.pref-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pref-text strong {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-weight: 600;
}

.pref-text small {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  line-height: 18px;
}

.pref-text code {
  padding: 1px 5px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--app-card);
  color: var(--md-sys-color-on-surface);
  font-size: 11px;
}

.pref-link {
  margin-left: var(--md-space-2);
  color: var(--app-accent);
  font-weight: 500;
  text-decoration: none;
}

.pref-link:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

@media (max-width: 720px) {
  .theme-cards,
  .font-cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

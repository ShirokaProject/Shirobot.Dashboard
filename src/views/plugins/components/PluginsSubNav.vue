<template>
  <LayoutGroup id="plugins-subnav">
    <nav class="plugins-subnav" aria-label="插件分类导航">
      <div class="subnav-section">
        <p class="subnav-section-label">管理与配置</p>

        <div class="subnav-parent-row">
          <button
            type="button"
            class="subnav-item parent"
            :class="{ active: tab === 'installed' && installedFilter === 'all' }"
            @click="selectInstalled('all')"
          >
            <motion.span
              v-if="tab === 'installed' && installedFilter === 'all'"
              layout-id="plugins-subnav-pill"
              class="subnav-active-bg"
              :transition="SPRING_PILL"
              aria-hidden="true"
            />
            <span class="subnav-item-inner">
              <MdIcon name="settings" class="subnav-icon" />
              <span class="subnav-label">已安装</span>
              <span class="subnav-count mono">{{ counts.installed }}</span>
            </span>
          </button>

          <button
            type="button"
            class="subnav-chevron-btn"
            :aria-expanded="installedOpen"
            aria-label="展开或收起已安装分类"
            @click.stop="installedOpen = !installedOpen"
          >
            <motion.span
              class="subnav-chevron-wrap"
              :animate="{ rotate: installedOpen ? 0 : -90 }"
              :transition="SPRING_FOLD"
            >
              <MdIcon name="expand_more" class="subnav-chevron" />
            </motion.span>
          </button>
        </div>

        <AnimatePresence :initial="false">
          <motion.div
            v-if="installedOpen"
            key="installed-children"
            class="subnav-fold"
            :initial="{ height: 0, opacity: 0 }"
            :animate="{ height: 'auto', opacity: 1 }"
            :exit="{ height: 0, opacity: 0 }"
            :transition="SPRING_FOLD"
          >
            <div class="subnav-children">
              <button
                type="button"
                class="subnav-child"
                :class="{ active: tab === 'installed' && installedFilter === 'attention' }"
                @click="selectInstalled('attention')"
              >
                <motion.span
                  v-if="tab === 'installed' && installedFilter === 'attention'"
                  layout-id="plugins-subnav-pill"
                  class="subnav-active-bg"
                  :transition="SPRING_PILL"
                  aria-hidden="true"
                />
                <span class="subnav-item-inner">
                  <span class="subnav-label">需要处理</span>
                  <span v-if="counts.attention" class="subnav-badge" :class="counts.errors > 0 ? 'error' : 'accent'">
                    {{ counts.attention }}
                  </span>
                </span>
              </button>

              <button
                type="button"
                class="subnav-child"
                :class="{ active: tab === 'installed' && installedFilter === 'enabled' }"
                @click="selectInstalled('enabled')"
              >
                <motion.span
                  v-if="tab === 'installed' && installedFilter === 'enabled'"
                  layout-id="plugins-subnav-pill"
                  class="subnav-active-bg"
                  :transition="SPRING_PILL"
                  aria-hidden="true"
                />
                <span class="subnav-item-inner">
                  <span class="subnav-label">已启用</span>
                  <span class="subnav-count mono">{{ counts.enabled }}</span>
                </span>
              </button>

              <button
                type="button"
                class="subnav-child"
                :class="{ active: tab === 'installed' && installedFilter === 'disabled' }"
                @click="selectInstalled('disabled')"
              >
                <motion.span
                  v-if="tab === 'installed' && installedFilter === 'disabled'"
                  layout-id="plugins-subnav-pill"
                  class="subnav-active-bg"
                  :transition="SPRING_PILL"
                  aria-hidden="true"
                />
                <span class="subnav-item-inner">
                  <span class="subnav-label">已停用</span>
                  <span class="subnav-count mono">{{ counts.disabled }}</span>
                </span>
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div class="subnav-divider" aria-hidden="true"></div>

      <div class="subnav-section">
        <p class="subnav-section-label">获取与下载</p>

        <button
          type="button"
          class="subnav-item"
          :class="{ active: tab === 'discover' && discoverView === 'catalog' }"
          @click="emit('select-discover', 'catalog')"
        >
          <motion.span
            v-if="tab === 'discover' && discoverView === 'catalog'"
            layout-id="plugins-subnav-pill"
            class="subnav-active-bg"
            :transition="SPRING_PILL"
            aria-hidden="true"
          />
          <span class="subnav-item-inner">
            <MdIcon name="download" class="subnav-icon" />
            <span class="subnav-label">插件市场</span>
            <span class="subnav-count mono">{{ counts.market }}</span>
          </span>
        </button>

        <button
          type="button"
          class="subnav-item"
          :class="{ active: tab === 'discover' && discoverView === 'direct' }"
          @click="emit('select-discover', 'direct')"
        >
          <motion.span
            v-if="tab === 'discover' && discoverView === 'direct'"
            layout-id="plugins-subnav-pill"
            class="subnav-active-bg"
            :transition="SPRING_PILL"
            aria-hidden="true"
          />
          <span class="subnav-item-inner">
            <MdIcon name="code" class="subnav-icon" />
            <span class="subnav-label">单个仓库</span>
            <span v-if="counts.direct" class="subnav-count mono">{{ counts.direct }}</span>
          </span>
        </button>

        <button
          type="button"
          class="subnav-item"
          @click="emit('upload')"
        >
          <span class="subnav-item-inner">
            <MdIcon name="upload" class="subnav-icon" />
            <span class="subnav-label">上传本地包</span>
          </span>
        </button>
      </div>
    </nav>
  </LayoutGroup>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { AnimatePresence, LayoutGroup, motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import { SPRING_FOLD, SPRING_PILL } from '../../../features/motionPresets'

export type InstalledFilter = 'all' | 'attention' | 'enabled' | 'disabled'

defineProps<{
  tab: 'installed' | 'discover'
  installedFilter: InstalledFilter
  discoverView: 'catalog' | 'direct'
  counts: {
    installed: number
    attention: number
    errors: number
    enabled: number
    disabled: number
    market: number
    direct: number
  }
}>()

const emit = defineEmits<{
  'select-installed': [filter: InstalledFilter]
  'select-discover': [view: 'catalog' | 'direct']
  upload: []
}>()

const installedOpen = ref(true)

function selectInstalled(filter: InstalledFilter) {
  emit('select-installed', filter)
}
</script>

<style scoped>
.plugins-subnav {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-2);
}

.subnav-section {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.subnav-divider {
  height: 1px;
  margin: var(--md-space-1) var(--md-space-2);
  background: var(--app-card-outline);
}

.subnav-section-label {
  margin: 0 0 var(--md-space-1) var(--md-space-3);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.subnav-parent-row {
  display: flex;
  align-items: center;
  gap: 2px;
}

.subnav-item,
.subnav-child {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  text-align: left;
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

.subnav-item {
  min-height: 38px;
  padding: 0 var(--md-space-3);
  font: var(--md-sys-typescale-label-large);
  font-size: 13px;
  font-weight: 500;
}

.subnav-item.parent {
  flex: 1;
  min-width: 0;
}

.subnav-child {
  min-height: 32px;
  padding: 0 var(--md-space-3);
  font: var(--md-sys-typescale-body-small);
}

@media (hover: hover) and (pointer: fine) {
  .subnav-item:not(.active):hover,
  .subnav-child:not(.active):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.subnav-item.active,
.subnav-child.active {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.subnav-active-bg {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.subnav-item-inner {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
}

.subnav-icon {
  font-size: 17px;
  opacity: 0.84;
}

.subnav-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.subnav-count {
  color: inherit;
  opacity: 0.72;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.subnav-chevron-btn {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--app-text-muted);
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .subnav-chevron-btn:hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.subnav-chevron-wrap {
  display: grid;
  place-items: center;
}

.subnav-chevron {
  font-size: 16px;
}

.subnav-fold {
  overflow: hidden;
}

/* Crisp indented hairline guide aligned beneath the parent icon */
.subnav-children {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 2px 0 2px 20px;
  padding-left: var(--md-space-3);
  border-left: 1px solid var(--app-card-outline);
}

.subnav-badge {
  min-width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 6px;
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.subnav-badge.accent {
  background: var(--md-sys-color-tertiary-container);
  color: var(--md-sys-color-on-tertiary-container);
}

.subnav-badge.error {
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}
</style>

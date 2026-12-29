<template>
  <div
    ref="shell"
    class="console-shell"
    :data-terminal-theme="terminalTheme"
    tabindex="0"
    @pointerenter="pointerInside = true"
    @pointerleave="onShellPointerLeave"
    @keydown="onKeydown"
  >
    <!-- High-density Kitty-inspired monospace console viewport -->
    <div class="console-main">
      <!-- Floating Kitty-style quick find overlay (Ctrl+F / Cmd+F) -->
      <AnimatePresence>
        <motion.div
          v-if="findOpen"
          key="logs-find-overlay"
          class="find-overlay"
          role="search"
          aria-label="在当前日志中快速查找"
          :initial="{ opacity: 0, y: -6, scale: 0.97 }"
          :animate="{ opacity: 1, y: 0, scale: 1 }"
          :exit="{ opacity: 0, y: -6, scale: 0.97 }"
          :transition="SPRING_POPOVER"
          @keydown.stop="onFindKeydown"
        >
          <div class="find-input-wrap" :class="{ invalid: findCompiled.invalid }">
            <MdIcon name="search" class="find-icon" />
            <input
              ref="findInput"
              v-model="findQuery"
              type="text"
              class="find-input"
              placeholder="查找日志…"
              spellcheck="false"
              autocomplete="off"
            />
            <span class="find-count" :class="{ empty: findQuery && !findMatches.length }">
              {{ findCounterText }}
            </span>
          </div>

          <div class="find-controls">
            <button
              type="button"
              class="find-toggle"
              :class="{ active: findCaseSensitive }"
              :aria-pressed="findCaseSensitive"
              title="区分大小写"
              @click="findCaseSensitive = !findCaseSensitive"
            >Aa</button>
            <button
              type="button"
              class="find-toggle"
              :class="{ active: findRegex }"
              :aria-pressed="findRegex"
              title="正则表达式"
              @click="findRegex = !findRegex"
            >.*</button>

            <span class="find-sep" aria-hidden="true" />

            <button
              type="button"
              class="find-btn"
              :disabled="!findMatches.length"
              title="上一个匹配 (Shift+Enter)"
              aria-label="上一个匹配"
              @click="stepMatch(-1)"
            >
              <MdIcon name="arrow_upward" />
            </button>
            <button
              type="button"
              class="find-btn"
              :disabled="!findMatches.length"
              title="下一个匹配 (Enter)"
              aria-label="下一个匹配"
              @click="stepMatch(1)"
            >
              <MdIcon name="arrow_downward" />
            </button>
            <button
              type="button"
              class="find-btn"
              title="关闭 (Esc)"
              aria-label="关闭查找"
              @click="closeFind"
            >
              <MdIcon name="close" />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>

      <div
        ref="scroller"
        class="console-lines"
        :class="{ nowrap: !softWrap }"
        role="log"
        aria-live="polite"
        @scroll="onScroll"
        @wheel.passive="stopJumping"
        @touchstart.passive="stopJumping"
        @pointerdown="stopJumping"
        @keydown="stopJumping"
      >
        <div
          ref="track"
          class="console-track"
          :style="{ height: virtualizer.getTotalSize() + 'px' }"
          @click="onTrackClick"
        >
          <div
            v-for="{ log, item } in visibleLogs"
            :ref="measureRow"
            :data-index="item.index"
            :style="{ top: item.start + 'px' }"
            :key="log.id"
            :data-id="log.id"
            class="log-line"
            :class="[
              `level-${log.level.toLowerCase()}`,
              {
                'is-find-match': findMatchIdSet.has(log.id),
                'is-find-active': activeMatchId === log.id,
                'is-copied': copiedLineId === log.id
              }
            ]"
            title="点击复制此行"
          >
            <span class="log-gutter">
              <time class="tok-time">[{{ log.time }}]</time>
              <span class="tok-level">[{{ levelTokens[log.level] }}]</span>
            </span>
            <div class="log-body">
              <button
                v-if="showSource"
                type="button"
                class="tok-source"
                :title="`只看 ${sourceLabel(log.source)}（${log.source}）`"
                @click.stop="emit('selectSource', log.source)"
              >({{ sourceLabel(log.source) }})</button>
              <span class="tok-msg">
                <template v-for="(block, bIndex) in blocksCache(log)" :key="bIndex">
                  <div v-if="block.type === 'json'" class="json-code-card" @click.stop>
                    <div class="json-code-head">
                      <span class="json-code-lang mono">JSON</span>
                      <button
                        type="button"
                        class="json-code-copy"
                        :class="{ copied: copiedBlockKey === `${log.id}:${bIndex}` }"
                        :title="copiedBlockKey === `${log.id}:${bIndex}` ? '已复制 JSON' : '复制 JSON'"
                        @click.stop="copySnippet(`${log.id}:${bIndex}`, block.text, 'block')"
                      >
                        <MdIcon :name="copiedBlockKey === `${log.id}:${bIndex}` ? 'check' : 'content_copy'" />
                        <span>{{ copiedBlockKey === `${log.id}:${bIndex}` ? '已复制' : '复制' }}</span>
                      </button>
                    </div>
                    <pre class="json-block"><template
                      v-if="activePattern && shouldHighlightLine(log.id)"
                    ><template v-for="(part, pIndex) in highlightParts(block.text, log.id)" :key="pIndex"><mark v-if="part.hit" :class="{ 'find-active-hit': part.active }">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></template><template
                      v-else
                    ><template v-for="(tok, tIndex) in tokenizeJson(block.text)" :key="tIndex"><span
                      v-if="tok.shortUrl"
                      class="url-inline-wrap"
                      @click.stop
                    ><button
                      v-if="!isUrlExpanded(log.id, tok.text)"
                      type="button"
                      class="url-fold-chip json-url-chip"
                      :title="`点击展开完整链接：${stripQuotes(tok.text)}`"
                      @click.stop="toggleUrl(log.id, tok.text)"
                    >"{{ tok.shortUrl }}"</button><span v-else class="url-expanded-chip json-url-expanded"><span class="url-expanded-text">{{ tok.text }}</span><button
                      type="button"
                      class="url-chip-action"
                      :class="{ copied: copiedUrlKey === urlKey(log.id, tok.text) }"
                      title="复制链接"
                      aria-label="复制链接"
                      @click.stop="copySnippet(urlKey(log.id, tok.text), stripQuotes(tok.text), 'url')"
                    ><MdIcon :name="copiedUrlKey === urlKey(log.id, tok.text) ? 'check' : 'content_copy'" /></button><button
                      type="button"
                      class="url-chip-action"
                      title="收起链接"
                      aria-label="收起链接"
                      @click.stop="toggleUrl(log.id, tok.text)"
                    ><MdIcon name="close" /></button></span></span><span
                      v-else
                      :class="tok.kind !== 'plain' ? `json-${tok.kind}` : undefined"
                    >{{ tok.text }}</span></template></template></pre>
                  </div>
                  <template v-else>
                    <template v-if="activePattern && shouldHighlightLine(log.id)">
                      <template v-for="(part, index) in highlightParts(block.text, log.id)" :key="index">
                        <mark v-if="part.hit" :class="{ 'find-active-hit': part.active }">{{ part.text }}</mark>
                        <template v-else>{{ part.text }}</template>
                      </template>
                    </template>
                    <template v-else>
                      <template v-for="(seg, sIndex) in splitLongUrls(block.text)" :key="sIndex">
                        <span v-if="seg.type === 'url'" class="url-inline-wrap" @click.stop>
                          <button
                            v-if="!isUrlExpanded(log.id, seg.text)"
                            type="button"
                            class="url-fold-chip"
                            :title="`点击展开完整链接：${seg.text}`"
                            @click.stop="toggleUrl(log.id, seg.text)"
                          >{{ seg.label }}</button>
                          <span v-else class="url-expanded-chip">
                            <span class="url-expanded-text">{{ seg.text }}</span>
                            <button
                              type="button"
                              class="url-chip-action"
                              :class="{ copied: copiedUrlKey === urlKey(log.id, seg.text) }"
                              title="复制链接"
                              aria-label="复制链接"
                              @click.stop="copySnippet(urlKey(log.id, seg.text), seg.text, 'url')"
                            >
                              <MdIcon :name="copiedUrlKey === urlKey(log.id, seg.text) ? 'check' : 'content_copy'" />
                            </button>
                            <button
                              type="button"
                              class="url-chip-action"
                              title="收起链接"
                              aria-label="收起链接"
                              @click.stop="toggleUrl(log.id, seg.text)"
                            >
                              <MdIcon name="close" />
                            </button>
                          </span>
                        </span>
                        <template v-else>{{ seg.text }}</template>
                      </template>
                    </template>
                  </template>
                </template>
              </span>
            </div>
          </div>

          <!-- Single lightweight copied badge shown briefly over the clicked line -->
          <AnimatePresence>
            <motion.span
              v-if="copiedLineId !== null"
              key="logs-copied-pill"
              class="line-copied-pill"
              :style="{ top: `${copiedTop}px` }"
              :initial="{ opacity: 0, scale: 0.92 }"
              :animate="{ opacity: 1, scale: 1 }"
              :exit="{ opacity: 0, scale: 0.92 }"
              :transition="SPRING_POPOVER"
              aria-live="polite"
            >
              <MdIcon name="check" />已复制
            </motion.span>
          </AnimatePresence>
        </div>

        <div v-if="!logs.length" class="stream-empty">
          <MdIcon :name="loading ? 'refresh' : emptyIcon" :class="{ spinning: loading }" />
          <strong>{{ emptyTitle }}</strong>
          <span>{{ emptyHint }}</span>
          <button v-if="!isToday && !loading" type="button" class="md-button outlined compact" @click="emit('selectToday')">
            回到今日实时日志
          </button>
        </div>
      </div>

      <LogTimeline v-if="logs.length" :logs="logs" :height="viewportHeight" :max="scrollMax"
        :offset="scrollOffset" :index="firstVisible" @seek="seek" @release="releaseSeek" />

      <!-- Unread floating banner only when scrolled up and new live lines arrive -->
      <AnimatePresence>
        <motion.button
          v-if="unseen > 0"
          key="logs-unread-pill"
          type="button"
          class="unread-pill"
          :initial="{ opacity: 0, y: 6, x: '-50%', scale: 0.94 }"
          :animate="{ opacity: 1, y: 0, x: '-50%', scale: 1 }"
          :exit="{ opacity: 0, y: 6, x: '-50%', scale: 0.94 }"
          :transition="SPRING_POPOVER"
          @click="jumpToBottom"
        >
          <MdIcon name="arrow_downward" />
          <span>{{ unseen }} 条新日志</span>
        </motion.button>
      </AnimatePresence>
    </div>

    <!-- Slim IDE-style right console tool rail -->
    <aside class="console-rail" aria-label="控制台快捷操作">
      <button
        type="button"
        class="rail-tool"
        :class="{ active: findOpen }"
        :disabled="!logs.length"
        aria-label="快速查找"
        aria-keyshortcuts="Control+f Meta+f"
        @click="openFind"
      >
        <MdIcon name="search" />
      </button>

      <span class="rail-sep" aria-hidden="true" />

      <el-tooltip content="回到开头" placement="left" :show-after="200">
        <button
          type="button"
          class="rail-tool"
          :disabled="!logs.length || !scrolledFromTop"
          aria-label="回到开头"
          @click="animateToTop"
        >
          <MdIcon name="arrow_upward" />
        </button>
      </el-tooltip>

      <el-tooltip :content="isToday ? (following ? '正在跟随最新日志' : '回到页底并跟随最新日志') : '回到页底'" placement="left" :show-after="200">
        <button
          type="button"
          class="rail-tool"
          :class="{ active: isToday && following && logs.length > 0 }"
          :disabled="!logs.length"
          aria-label="回到页底"
          @click="jumpToBottom"
        >
          <MdIcon name="arrow_downward" />
        </button>
      </el-tooltip>

      <span class="rail-sep" aria-hidden="true" />

      <el-tooltip :content="softWrap ? '关闭自动换行，改为横向滚动' : '开启自动换行'" placement="left" :show-after="200">
        <button
          type="button"
          class="rail-tool"
          :class="{ active: softWrap }"
          :aria-pressed="softWrap"
          aria-label="切换自动换行"
          @click="softWrap = !softWrap"
        >
          <MdIcon name="wrap_text" />
        </button>
      </el-tooltip>

      <el-tooltip :content="copied ? '已复制当前日志' : '复制当前显示的日志'" placement="left" :show-after="200">
        <button
          type="button"
          class="rail-tool"
          :disabled="!logs.length"
          aria-label="复制日志"
          @click="copyVisibleLogs"
        >
          <MdIcon :name="copied ? 'check' : 'content_copy'" />
        </button>
      </el-tooltip>

      <span class="rail-sep" aria-hidden="true" />

      <el-tooltip content="清屏（不影响后端日志）" placement="left" :show-after="200">
        <button
          type="button"
          class="rail-tool danger"
          :disabled="!totalCount"
          aria-label="清屏"
          @click="emit('clear')"
        >
          <MdIcon name="delete" />
        </button>
      </el-tooltip>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { useVirtualizer } from '@tanstack/vue-virtual'
import LogTimeline from './LogTimeline.vue'
import { jumpToLogEnd } from '../../../features/logs/scrollEnd'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import type { LogTerminalTheme } from '../../../features/dashboardPrefs'
import { SPRING_POPOVER } from '../../../features/motionPresets'
import type { LogLevel, RuntimeLog } from '../../../features/logs/types'
import {
  compileFindPattern,
  formatLogMessage,
  parseStructuredMessageBlocks,
  splitHighlightParts,
  splitLongUrls,
  tokenizeJson,
  type FormattedMessageBlock
} from '../../../features/logs/utils'

const props = defineProps<{
  logs: RuntimeLog[]
  totalCount: number
  showSource: boolean
  sourceLabel: (source: string) => string
  normalizedKeyword: string
  isToday: boolean
  loading: boolean
  emptyIcon: string
  emptyTitle: string
  emptyHint: string
  resetKey: string
  terminalTheme: LogTerminalTheme
  showLogIds: boolean
}>()

const emit = defineEmits<{
  selectSource: [source: string]
  selectToday: []
  clear: []
  visibleRange: [label: string]
}>()

const levelTokens: Record<LogLevel, string> = {
  LOG: 'LOG',
  INFO: 'INFO',
  SUCCESS: 'SUCCESS',
  WARN: 'WARN',
  ERROR: 'ERROR'
}

const shell = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const findInput = ref<HTMLInputElement | null>(null)

const following = ref(true)
const scrolledFromTop = ref(false)
const softWrap = ref(true)
const virtualizer = useVirtualizer(computed(() => {
  const logs = props.logs
  return {
    count: logs.length,
    getScrollElement: () => scroller.value,
    estimateSize: () => 24,
    getItemKey: (index: number) => logs[index]!.id,
    overscan: 12,
    anchorTo: 'end' as const
  }
}))
const visibleLogs = computed(() => virtualizer.value.getVirtualItems()
  .filter(item => item.index < props.logs.length)
  .map(item => ({ item, log: props.logs[item.index]! })))

function measureRow(element: unknown) {
  if (element instanceof HTMLElement) virtualizer.value.measureElement(element)
}

const viewportHeight = ref(0)
const scrollMax = ref(0)
const scrollOffset = ref(0)
const firstVisible = computed(() => virtualizer.value.getVirtualItemForOffset(
  Math.max(0, scrollOffset.value - 8)
)?.index ?? 0)

function updateTimeline() {
  const el = scroller.value
  if (!el) return
  viewportHeight.value = el.clientHeight
  scrollMax.value = Math.max(0, el.scrollHeight - el.clientHeight)
  scrollOffset.value = el.scrollTop
}
const timelineObserver = new ResizeObserver(updateTimeline)
function seek(ratio: number) {
  const el = scroller.value
  if (!el) return
  stopJumping()
  following.value = false
  glide?.cancel()
  el.scrollTop = ratio * (el.scrollHeight - el.clientHeight)
  updateTimeline()
}
function releaseSeek(ratio: number) {
  if (ratio <= 0) jumpToTop()
  else if (ratio >= 1) jumpToBottom()
  else seek(ratio)
}

const copied = ref(false)
const seenId = ref(0)
const pointerInside = ref(false)

// Single-click line copy feedback state & per-URL fold state
const copiedLineId = ref<number | null>(null)
const copiedTop = ref(0)
const copiedBlockKey = ref<string | null>(null)
const copiedUrlKey = ref<string | null>(null)
const expandedUrls = ref<Set<string>>(new Set())
let copiedSnippetTimer: ReturnType<typeof window.setTimeout> | undefined

function stripQuotes(value: string) {
  return value.length >= 2 && value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value
}

async function copySnippet(key: string, text: string, kind: 'block' | 'url') {
  try {
    await navigator.clipboard.writeText(text)
    if (kind === 'block') copiedBlockKey.value = key
    else copiedUrlKey.value = key
    window.clearTimeout(copiedSnippetTimer)
    copiedSnippetTimer = window.setTimeout(() => {
      if (copiedBlockKey.value === key) copiedBlockKey.value = null
      if (copiedUrlKey.value === key) copiedUrlKey.value = null
    }, 1200)
  } catch {
    // Ignore clipboard rejection in restricted contexts
  }
}

function urlKey(logId: number, url: string) {
  return `${logId}:${url}`
}

function isUrlExpanded(logId: number, url: string) {
  return expandedUrls.value.has(urlKey(logId, url))
}

function toggleUrl(logId: number, url: string) {
  const key = urlKey(logId, url)
  const next = new Set(expandedUrls.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedUrls.value = next
}

// Kitty-style floating find state
const findOpen = ref(false)
const findQuery = ref('')
const findCaseSensitive = ref(false)
const findRegex = ref(false)
const activeMatchIndex = ref(0)

let copiedTimer: ReturnType<typeof window.setTimeout> | undefined
let copiedLineTimer: ReturnType<typeof window.setTimeout> | undefined

function displayMessage(message: string) {
  return formatLogMessage(message, props.showLogIds)
}

// Parse structured data only for rows being rendered or explicitly copied.
const blocksCache = computed(() => {
  const showIds = props.showLogIds
  const cache = new WeakMap<RuntimeLog, FormattedMessageBlock[]>()
  return (log: RuntimeLog) => {
    let blocks = cache.get(log)
    if (!blocks) {
      blocks = parseStructuredMessageBlocks(formatLogMessage(log.message, showIds))
      cache.set(log, blocks)
    }
    return blocks
  }
})

function formatLineForCopy(log: RuntimeLog) {
  const blocks = blocksCache.value(log)
  const text = blocks.map(block => block.text).join('\n')
  return `[${log.time}] [${levelTokens[log.level]}] (${props.sourceLabel(log.source)}) ${text}`
}

// Compile quick-find matcher (takes priority inside console), else fall back to top filter keyword
const findCompiled = computed(() => compileFindPattern(findQuery.value, {
  caseSensitive: findCaseSensitive.value,
  regex: findRegex.value
}))

const keywordPattern = computed(() => compileFindPattern(props.normalizedKeyword, { caseSensitive: false }).regex)

const activePattern = computed(() =>
  findOpen.value && findQuery.value ? findCompiled.value.regex : keywordPattern.value
)

const findMatches = computed(() => {
  if (!findOpen.value || !findCompiled.value.regex) return [] as number[]
  const regex = new RegExp(findCompiled.value.regex.source, findCompiled.value.regex.flags.replace('g', ''))
  const ids: number[] = []
  for (const log of props.logs) {
    const hay = displayMessage(log.message)
    if (regex.test(hay) || regex.test(props.sourceLabel(log.source))) ids.push(log.id)
  }
  return ids
})

const findMatchIdSet = computed(() => new Set(findMatches.value))

const activeMatchId = computed(() => {
  if (!findMatches.value.length) return null
  const idx = Math.min(Math.max(activeMatchIndex.value, 0), findMatches.value.length - 1)
  return findMatches.value[idx] ?? null
})

const findCounterText = computed(() => {
  if (findCompiled.value.invalid) return '正则无效'
  if (!findQuery.value) return ''
  if (!findMatches.value.length) return '无匹配'
  return `${activeMatchIndex.value + 1} / ${findMatches.value.length}`
})

function shouldHighlightLine(id: number) {
  if (findOpen.value && findQuery.value) return findMatchIdSet.value.has(id)
  return Boolean(props.normalizedKeyword)
}

function highlightParts(text: string, logId: number) {
  return splitHighlightParts(text, activePattern.value, findOpen.value && activeMatchId.value === logId)
}

function scrollToMatch(logId: number | null) {
  if (logId === null) return
  stopJumping()
  following.value = false
  const index = props.logs.findIndex(log => log.id === logId)
  if (index >= 0) virtualizer.value.scrollToIndex(index, { align: 'center' })
}

function stepMatch(delta: number) {
  if (!findMatches.value.length) return
  const count = findMatches.value.length
  activeMatchIndex.value = (activeMatchIndex.value + delta + count) % count
  scrollToMatch(activeMatchId.value)
}

function openFind() {
  const selection = window.getSelection()?.toString().trim()
  if (selection && !selection.includes('\n') && selection.length <= 120) {
    findQuery.value = selection
  }
  findOpen.value = true
  nextTick(() => {
    findInput.value?.focus()
    findInput.value?.select()
    if (findMatches.value.length) scrollToMatch(activeMatchId.value)
  })
}

function closeFind() {
  findOpen.value = false
  nextTick(() => shell.value?.focus({ preventScroll: true }))
}

function onFindKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeFind()
    return
  }
  if (event.key === 'Enter' || event.key === 'F3') {
    event.preventDefault()
    stepMatch(event.shiftKey ? -1 : 1)
  }
}

function onKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    openFind()
    return
  }
  if (event.key === 'F3' && findOpen.value) {
    event.preventDefault()
    stepMatch(event.shiftKey ? -1 : 1)
    return
  }
  if (event.key === 'Escape' && findOpen.value) {
    event.preventDefault()
    closeFind()
  }
}

function onGlobalKeydown(event: KeyboardEvent) {
  if (!((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f')) return
  const root = shell.value
  if (!root) return
  const target = event.target as HTMLElement | null
  const insideShell = Boolean(target && root.contains(target))
  const inOtherInput = Boolean(target && target !== findInput.value &&
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  if (insideShell || (pointerInside.value && !inOtherInput)) {
    event.preventDefault()
    openFind()
  }
}

function onTrackClick(event: MouseEvent) {
  // Don't hijack drag text selection or clicks on interactive buttons inside a row.
  if (window.getSelection()?.toString()) return
  const target = event.target as HTMLElement | null
  if (target?.closest('button, a')) return
  const row = target?.closest<HTMLElement>('.log-line')
  if (!row) return
  const log = props.logs[Number(row.dataset.index)]
  if (!log) return
  copiedTop.value = row.offsetTop + 2
  void copySingleLog(log)
}

function onShellPointerLeave() {
  pointerInside.value = false
}

async function copySingleLog(log: RuntimeLog) {
  try {
    await navigator.clipboard.writeText(formatLineForCopy(log))
    copiedLineId.value = log.id
    window.clearTimeout(copiedLineTimer)
    copiedLineTimer = window.setTimeout(() => { copiedLineId.value = null }, 1100)
  } catch {
    // Ignore clipboard rejection in restricted contexts
  }
}

const unseen = computed(() => {
  if (!props.isToday || following.value) return 0
  return props.logs.filter(log => log.id > seenId.value).length
})

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
let glide: Animation | null = null
let jumping: 'none' | 'bottom' = 'none'

function markSeen() {
  seenId.value = props.logs.at(-1)?.id ?? 0
}

function glideOffset() {
  if (!glide || glide.playState !== 'running' || !track.value) return 0
  const transform = getComputedStyle(track.value).transform
  return transform === 'none' ? 0 : new DOMMatrix(transform).m42
}

let rangeRaf = 0
let lastEmittedRange = ''

function parseClockMinutes(time: string) {
  const match = time.match(/^(\d{2}):(\d{2})/)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

function formatRelativeAge(latestMin: number | null, topMin: number | null) {
  if (latestMin === null || topMin === null) return ''
  let diff = latestMin - topMin
  if (diff < 0) diff += 24 * 60
  if (diff < 1) return '刚刚'
  if (diff < 60) return `${diff} 分钟前`
  const hours = Math.floor(diff / 60)
  return `${hours} 小时前`
}

function updateVisibleRange() {
  rangeRaf = 0
  const el = scroller.value
  const trackEl = track.value
  if (!el || !trackEl || !props.logs.length || following.value) {
    if (lastEmittedRange) {
      lastEmittedRange = ''
      emit('visibleRange', '')
    }
    return
  }

  const rows = trackEl.children
  if (!rows.length) return
  const viewTop = el.scrollTop
  const viewBottom = viewTop + el.clientHeight

  let firstEl: HTMLElement | null = null
  let lastEl: HTMLElement | null = null
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i] as HTMLElement
    if (!row.dataset.index) continue
    const top = row.offsetTop
    const bottom = top + row.offsetHeight
    if (bottom > viewTop && !firstEl) firstEl = row
    if (top < viewBottom) lastEl = row
    else break
  }

  const firstLog = firstEl ? props.logs[Number(firstEl.dataset.index)] : null
  const lastLog = lastEl ? props.logs[Number(lastEl.dataset.index)] : null
  if (!firstLog) return

  const startClock = firstLog.time.slice(0, 5)
  const endClock = (lastLog ?? firstLog).time.slice(0, 5)
  const latestLog = props.logs.at(-1)
  const age = latestLog ? formatRelativeAge(parseClockMinutes(latestLog.time), parseClockMinutes(firstLog.time)) : ''
  const rangeText = startClock === endClock ? startClock : `${startClock}–${endClock}`
  const label = age ? `${rangeText} · ${age}` : rangeText
  if (label !== lastEmittedRange) {
    lastEmittedRange = label
    emit('visibleRange', label)
  }
}

function scheduleVisibleRange() {
  if (rangeRaf) return
  rangeRaf = window.requestAnimationFrame(updateVisibleRange)
}

function syncScrollFlags() {
  const el = scroller.value
  if (!el) return
  const effectiveHeight = el.scrollHeight - glideOffset()
  updateTimeline()
  scrolledFromTop.value = el.scrollTop > 0
  const atBottom = effectiveHeight - el.scrollTop - el.clientHeight < 28
  if (jumping === 'bottom') return
  following.value = atBottom
  if (following.value) markSeen()
  scheduleVisibleRange()
}

function onScroll() {
  syncScrollFlags()
}

let cancelEndJump: (() => void) | undefined
let topFrame = 0
let topMotion: Animation | undefined
function stopJumping() {
  cancelAnimationFrame(topFrame)
  topMotion?.cancel()
  topMotion = undefined
  virtualizer.value.cancelScroll()
  cancelEndJump?.()
  cancelEndJump = undefined
  jumping = 'none'
}

function animateToTop() {
  const el = scroller.value
  if (!el || !el.scrollTop) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return jumpToTop()
  stopJumping()
  glide?.cancel()
  following.value = false
  const distance = el.scrollTop
  if (distance <= el.clientHeight * 1.5) {
    const start = performance.now()
    const duration = Math.min(280, 140 + distance * 0.18)
    const step = (now: number) => {
      const progress = Math.max(0, (now - start) / duration)
      if (progress >= 1) return jumpToTop()
      el.scrollTop = distance * (1 - progress) ** 3
      topFrame = requestAnimationFrame(step)
    }
    topFrame = requestAnimationFrame(step)
    return
  }

  // Bridge distant windows without measuring every intermediate log row.
  const exit = el.animate([
    { transform: 'translateY(0)', opacity: 1 },
    { transform: 'translateY(32px)', opacity: 0 }
  ], { duration: 100, easing: 'ease-in', fill: 'forwards' })
  topMotion = exit
  exit.onfinish = () => {
    if (topMotion !== exit) return
    jumpToTop()
    topMotion = el.animate([
      { transform: 'translateY(-42px)', opacity: 0 },
      { transform: 'translateY(0)', opacity: 1 }
    ], { duration: 230, easing: EASE_OUT })
  }
}

function jumpToTop() {
  // A native smooth scroll is interrupted by dynamic row height corrections.
  seek(0)
  virtualizer.value.scrollToOffset(0, { align: 'start', behavior: 'auto' })
  syncScrollFlags()
}

function jumpToBottom() {
  const el = scroller.value
  if (!el) return
  stopJumping()
  glide?.cancel()
  following.value = true
  jumping = 'bottom'
  markSeen()
  cancelEndJump = jumpToLogEnd(el, () => {
    cancelEndJump = undefined
    jumping = 'none'
    syncScrollFlags()
  })
}

async function copyVisibleLogs() {
  if (!props.logs.length) return
  const text = props.logs.map(formatLineForCopy).join('\n')
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    window.clearTimeout(copiedTimer)
    copiedTimer = window.setTimeout(() => { copied.value = false }, 1800)
  } catch {
    // Ignore clipboard rejection in restricted contexts
  }
}

function glideIn(shift: number, firstNewId: number) {
  const element = scroller.value
  const lines = track.value
  if (!element || !lines || shift <= 0) return
  const fresh = Array.from(lines.children).filter(line =>
    line.classList.contains('log-line') && Number((line as HTMLElement).dataset.id) >= firstNewId
  )
  if (!fresh.length || fresh.length > 20) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  for (const line of fresh) line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: EASE_OUT })
  if (reduce || shift > element.clientHeight / 2) return
  const from = shift + glideOffset()
  glide?.cancel()
  glide = lines.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], { duration: 200, easing: EASE_OUT })
}

watch([findQuery, findCaseSensitive, findRegex], () => {
  activeMatchIndex.value = findMatches.value.length ? findMatches.value.length - 1 : 0
  if (findOpen.value && findMatches.value.length) scrollToMatch(activeMatchId.value)
})

watch(() => props.logs.at(-1)?.id, async (latest, previous) => {
  if (!following.value || !props.isToday || latest === undefined) return
  markSeen()
  const anchor = previous === undefined ? null : track.value?.querySelector<HTMLElement>(`[data-id="${previous}"]`)
  const before = anchor?.getBoundingClientRect().top ?? 0
  await nextTick()
  if (!following.value) return
  jumpToBottom()
  if (anchor?.isConnected && previous !== undefined && latest > previous) {
    const firstNewId = previous + 1
    glideIn(before - anchor.getBoundingClientRect().top, firstNewId)
  }
  syncScrollFlags()
})

// A new filter or a completed history request always opens at its newest
// match. Subsequent live appends respect a reader who has scrolled up.
watch([() => props.resetKey, () => props.loading, () => !!props.logs.length], async () => {
  stopJumping()
  following.value = true
  copiedLineId.value = null
  if (!props.logs.length || props.loading) return
  await nextTick()
  jumpToBottom()
}, { immediate: true })

watch([softWrap, () => props.showLogIds], async () => {
  const pinned = following.value
  virtualizer.value.measure()
  await nextTick()
  if (pinned) jumpToBottom()
})

onMounted(() => {
  if (scroller.value) timelineObserver.observe(scroller.value)
  if (track.value) timelineObserver.observe(track.value)
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  stopJumping()
  timelineObserver.disconnect()
  window.removeEventListener('keydown', onGlobalKeydown)
  window.clearTimeout(copiedTimer)
  window.clearTimeout(copiedLineTimer)
  window.clearTimeout(copiedSnippetTimer)
  if (rangeRaf) window.cancelAnimationFrame(rangeRaf)
})
</script>

<style scoped>
/* Kitty-inspired high-density monospace console: stream | slim 38px right tool rail */
.console-shell {
  min-height: 0;
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 38px;
  overflow: hidden;
  outline: none;
  background: var(--app-terminal-bg);
  color: var(--app-terminal-text);
  color-scheme: dark;
}

.console-shell[data-terminal-theme='light'] {
  color-scheme: light;
}

.console-main {
  position: relative;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* Floating Kitty-style find overlay */
.find-overlay {
  position: absolute;
  top: var(--md-space-2);
  right: var(--md-space-3);
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100% - 24px);
  padding: 4px 6px;
  border: 1px solid var(--app-terminal-border);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--app-terminal-rail-bg);
  box-shadow: var(--md-sys-elevation-level2);
}

.find-input-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 190px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--app-terminal-border);
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-terminal-bg);
}

.find-input-wrap:focus-within {
  border-color: var(--app-terminal-time);
}

.find-input-wrap.invalid {
  border-color: var(--app-terminal-error);
}

.find-icon {
  font-size: 14px;
  color: var(--app-terminal-muted);
}

.find-input {
  width: 140px;
  min-width: 0;
  flex: 1;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--app-terminal-text);
  font: 400 12px / 1 var(--font-mono);
}

.find-input::placeholder {
  color: var(--app-terminal-muted);
}

.find-count {
  flex: 0 0 auto;
  color: var(--app-terminal-muted);
  font: 500 11px / 1 var(--font-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.find-count.empty {
  color: var(--app-terminal-error);
}

.find-controls {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.find-toggle,
.find-btn {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--app-terminal-muted);
  cursor: pointer;
  font: 600 11px / 1 var(--font-mono);
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.find-btn .md-icon {
  font-size: 15px;
}

.find-toggle:hover,
.find-btn:hover:not(:disabled) {
  background: var(--app-terminal-hover);
  color: var(--app-terminal-text);
}

.find-toggle.active {
  background: var(--app-terminal-active);
  color: var(--app-terminal-time);
}

.find-btn:disabled {
  cursor: default;
  opacity: 0.3;
}

.find-sep {
  width: 1px;
  height: 16px;
  margin-inline: 2px;
  background: var(--app-terminal-border);
}

.console-lines {
  flex: 1;
  min-height: 0;
  overflow: auto;
  box-sizing: border-box;
  padding: var(--md-space-2) 0 var(--md-space-5);
  /* Unified monospace token from typography.css (MapleMonoNormal + consistent CJK fallback) */
  font: 400 12.5px / 1.62 var(--font-mono);
  font-feature-settings: 'zero' 1, 'ss01' 1;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: 0.01em;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizelegibility;
  overscroll-behavior: contain;
  overflow-anchor: none;
  scrollbar-width: none;
}

.console-lines.nowrap {
  scrollbar-width: auto;
}

.console-lines::-webkit-scrollbar {
  width: 0;
  height: 8px;
}

.console-lines::-webkit-scrollbar-thumb {
  background: var(--app-terminal-scrollbar);
  border-radius: 99px;
}

.console-track {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: none;
}

/* Hanging-indent 2-column log row: fixed [HH:mm:ss] [LEVEL] gutter | aligned body */
.log-line {
  position: absolute;
  width: 100%;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 6px;
  align-items: start;
  padding: 2px var(--md-space-4);
  border-left: 2px solid transparent;
  color: var(--app-terminal-text);
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    border-color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.log-gutter {
  display: inline-flex;
  align-items: baseline;
  white-space: nowrap;
}

.log-body {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.json-code-card {
  margin: 5px 0 3px;
  overflow: hidden;
  border: 1px solid var(--app-terminal-border);
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-terminal-rail-bg);
}

.json-code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 26px;
  padding: 0 8px 0 10px;
  border-bottom: 1px solid var(--app-terminal-border);
  background: var(--app-terminal-bg);
}

.json-code-lang {
  color: var(--app-terminal-muted);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.json-code-copy {
  height: 20px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: transparent;
  color: var(--app-terminal-muted);
  font: 500 10.5px / 1 var(--font-mono);
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.json-code-copy .md-icon {
  font-size: 12px;
}

.json-code-copy:hover {
  background: var(--app-terminal-hover);
  color: var(--app-terminal-text);
}

.json-code-copy.copied {
  color: var(--app-terminal-info);
}

.json-block {
  margin: 0;
  padding: 8px 10px;
  overflow-x: auto;
  font: inherit;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.json-key {
  color: var(--app-terminal-time);
}

.json-string {
  color: var(--app-terminal-info);
}

.json-number,
.json-boolean {
  color: var(--app-terminal-warn);
}

.json-null {
  color: var(--app-terminal-error);
}

.json-punct {
  color: var(--app-terminal-muted);
}

.url-inline-wrap {
  display: inline;
}

.url-fold-chip {
  display: inline;
  padding: 0 5px;
  border: 1px solid var(--app-terminal-border);
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--app-terminal-rail-bg);
  color: var(--app-terminal-time);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
  overflow-wrap: anywhere;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    border-color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.url-fold-chip:hover {
  background: var(--app-terminal-active);
  border-color: var(--app-terminal-time);
}

.json-url-chip {
  background: var(--app-terminal-bg);
  color: var(--app-terminal-info);
}

.url-expanded-chip {
  display: inline;
  padding: 1px 4px;
  border: 1px solid var(--app-terminal-border);
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--app-terminal-rail-bg);
  color: var(--app-terminal-time);
  font-size: 11.5px;
}

.json-url-expanded {
  background: var(--app-terminal-bg);
  color: var(--app-terminal-info);
}

.url-expanded-text {
  user-select: text;
  overflow-wrap: anywhere;
}

.url-chip-action {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  margin-left: 3px;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: transparent;
  color: var(--app-terminal-muted);
  font-size: 12px;
  vertical-align: text-bottom;
  cursor: pointer;
}

.url-chip-action:hover {
  background: var(--app-terminal-hover);
  color: var(--app-terminal-text);
}

.url-chip-action.copied {
  color: var(--app-terminal-info);
}

.log-line.is-copied {
  border-left-color: var(--app-terminal-info);
  background: var(--app-terminal-active);
}

.console-lines.nowrap .log-line {
  width: max-content;
  min-width: 100%;
  box-sizing: border-box;
}

.console-lines.nowrap .log-body,
.console-lines.nowrap .json-block {
  white-space: pre;
  overflow-wrap: normal;
}

@media (hover: hover) and (pointer: fine) {
  .log-line:hover {
    background: var(--app-terminal-hover);
  }
}

.log-line.is-find-match {
  background: var(--app-terminal-hover);
}

.log-line.is-find-active {
  border-left-color: var(--app-terminal-warn);
  background: var(--app-terminal-warn-bg);
}

.tok-time {
  margin-right: 7px;
  color: var(--app-terminal-time);
  font-variant-numeric: tabular-nums;
}

.tok-level {
  display: inline-block;
  min-width: 9ch;
  margin-right: 6px;
  color: var(--app-terminal-info);
  font-weight: 500;
  font-variant-ligatures: none;
}

.level-log .tok-level {
  color: var(--app-terminal-muted);
}

.level-info .tok-level {
  color: var(--app-terminal-info);
}

.level-success .tok-level {
  color: var(--app-terminal-info);
  font-weight: 600;
}

.level-warn {
  border-left-color: var(--app-terminal-warn);
  background: var(--app-terminal-warn-bg);
}

.level-warn .tok-level {
  color: var(--app-terminal-warn);
  font-weight: 600;
}

.level-error {
  border-left-color: var(--app-terminal-error);
  background: var(--app-terminal-error-bg);
}

.level-error .tok-level {
  color: var(--app-terminal-error);
  font-weight: 700;
}

.tok-source {
  margin-right: 7px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--app-terminal-source);
  cursor: pointer;
  font: inherit;
  font-weight: 500;
}

.tok-source:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.tok-msg {
  color: var(--app-terminal-text);
}

.level-log .tok-msg {
  color: var(--app-terminal-text);
}

.tok-msg mark {
  padding: 0 2px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--app-terminal-mark-bg);
  color: var(--app-terminal-mark-text);
}

.tok-msg mark.find-active-hit {
  background: var(--app-terminal-warn);
  color: var(--app-terminal-bg);
  box-shadow: 0 0 0 1px var(--app-terminal-warn);
}

/* Single floating confirmation badge shown briefly over the clicked line */
.line-copied-pill {
  position: absolute;
  right: 12px;
  z-index: 4;
  height: 22px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid var(--app-terminal-info);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-terminal-rail-bg);
  color: var(--app-terminal-info);
  font: 500 11px / 1 var(--font-mono);
  pointer-events: none;
  box-shadow: var(--md-sys-elevation-soft);
}

.line-copied-pill .md-icon {
  font-size: 13px;
}

/* Slim vertical console tool rail */
.console-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: var(--md-space-2) 4px;
  border-left: 1px solid var(--app-terminal-border);
  background: var(--app-terminal-rail-bg);
}

.rail-sep {
  width: 18px;
  height: 1px;
  margin: 2px 0;
  background: var(--app-terminal-border);
}

.rail-tool {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--app-terminal-muted);
  font-size: 16px;
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.rail-tool:active:not(:disabled) {
  transform: scale(0.92);
}

@media (hover: hover) and (pointer: fine) {
  .rail-tool:hover:not(:disabled) {
    background: var(--app-terminal-hover);
    color: var(--app-terminal-text);
  }

  .rail-tool.danger:hover:not(:disabled) {
    background: var(--app-terminal-error-bg);
    color: var(--app-terminal-error);
  }
}

.rail-tool.active {
  background: var(--app-terminal-active);
  color: var(--app-terminal-text);
}

.rail-tool:disabled {
  cursor: default;
  opacity: 0.3;
}

.stream-empty {
  height: 100%;
  min-height: 260px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--md-space-2);
  color: var(--app-terminal-muted);
  font: var(--md-sys-typescale-body-small);
}

.stream-empty > .md-icon {
  width: 48px;
  height: 48px;
  box-sizing: border-box;
  padding: 12px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-terminal-rail-bg);
  color: var(--app-terminal-text);
}

.stream-empty strong {
  color: var(--app-terminal-text);
  font: var(--md-sys-typescale-title-small);
}

.unread-pill {
  position: absolute;
  bottom: var(--md-space-3);
  left: 50%;
  z-index: 5;
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 var(--md-space-3);
  border: 1px solid var(--app-terminal-border);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-terminal-rail-bg);
  color: var(--app-terminal-text);
  box-shadow: var(--md-sys-elevation-level2);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  font-weight: 600;
  transition: box-shadow var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.unread-pill .md-icon {
  font-size: 15px;
}

@media (max-width: 960px) {
  .console-shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }

  .console-rail {
    grid-row: 1;
    flex-direction: row;
    justify-content: space-around;
    gap: 2px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--app-terminal-border);
    border-left: 0;
  }

  .rail-sep {
    width: 1px;
    height: 18px;
    margin: 0 2px;
  }

  .rail-tool {
    width: 40px;
    height: 40px;
    font-size: 18px;
  }
}

@media (max-width: 720px) {
  .find-overlay {
    top: 8px;
    right: 8px;
    left: 8px;
    max-width: none;
    flex-wrap: wrap;
  }

  .find-input-wrap {
    flex: 1 1 160px;
    min-width: 0;
  }

  .console-lines {
    padding: 8px 0 12px;
    font-size: 12px;
    line-height: 1.55;
  }

  .log-line {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 2px;
    padding: 6px 12px;
    border-bottom: 1px solid var(--app-terminal-border);
  }

  .log-gutter {
    gap: 6px;
    font-size: 11px;
    line-height: 1.3;
  }

  .tok-time {
    margin-right: 0;
  }

  .tok-level {
    min-width: 0;
    margin-right: 0;
  }

  .console-lines.nowrap .log-line {
    width: max-content;
    min-width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rail-tool:active:not(:disabled) {
    transform: none;
  }
}
</style>

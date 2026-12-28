<template>
  <div v-if="messages.length" class="preview-strip" aria-label="近期消息预览">
    <div class="preview-head">
      <div class="preview-head-left">
        <span class="preview-title">近期消息预览</span>
        <span class="preview-scope-chip">{{ scopeLabel }}</span>
      </div>

      <div v-if="limitOptions?.length" class="limit-control" role="radiogroup" aria-label="近期消息条数">
        <button
          v-for="count in limitOptions"
          :key="count"
          type="button"
          role="radio"
          class="limit-btn"
          :class="{ selected: limit === count }"
          :aria-checked="limit === count"
          @click="emit('update:limit', count)"
        >
          <motion.span
            v-if="limit === count"
            layout-id="overview-limit-thumb"
            class="limit-thumb"
            :transition="SPRING_PILL"
            aria-hidden="true"
          />
          <span class="limit-label">{{ count }}条</span>
        </button>
      </div>
    </div>

    <ul ref="listRef" class="preview-list">
      <li
        v-for="msg in messages"
        :key="msg.id"
        :data-msg-id="msg.id"
        class="preview-row"
        :class="{ 'is-self': msg.self, 'is-highlighted': msg.id === highlightedId }"
      >
        <template v-if="!msg.self">
          <img
            v-if="showAvatar(msg)"
            :src="msg.avatar!"
            :alt="msg.sender"
            class="preview-avatar"
            @error="markAvatarFailed(msg.avatar!)"
          />
          <span v-else class="preview-avatar preview-avatar-fallback" aria-hidden="true">
            {{ initialOf(msg.sender) }}
          </span>
        </template>
        <div class="preview-body">
          <div class="preview-meta">
            <strong class="preview-sender">{{ msg.sender }}</strong>
            <span class="preview-id mono">{{ msg.senderId }}</span>
            <span v-if="!msg.self && msg.groupName" class="preview-group">{{ msg.groupName }}</span>
            <span class="preview-time mono">{{ msg.time }}</span>
          </div>
          <p class="preview-bubble">{{ msg.content }}</p>
        </div>
        <template v-if="msg.self">
          <img
            v-if="showAvatar(msg)"
            :src="msg.avatar!"
            :alt="msg.sender"
            class="preview-avatar"
            @error="markAvatarFailed(msg.avatar!)"
          />
          <span v-else class="preview-avatar preview-avatar-fallback is-self" aria-hidden="true">
            {{ initialOf(msg.sender) }}
          </span>
        </template>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { motion } from 'motion-v'
import { SPRING_PILL } from '../../motionPresets'

export interface PreviewMessageItem {
  id: string
  sender: string
  senderId: string
  avatar?: string | null
  time: string
  content: string
  groupName?: string
  self?: boolean
}

const props = defineProps<{
  messages: PreviewMessageItem[]
  scopeLabel: string
  activeTime?: string | null
  limit?: number
  limitOptions?: readonly number[]
}>()

const emit = defineEmits<{
  'update:limit': [limit: number]
}>()

const listRef = ref<HTMLElement | null>(null)
const failedAvatars = reactive(new Set<string>())

function showAvatar(msg: PreviewMessageItem) {
  return Boolean(msg.avatar && !failedAvatars.has(msg.avatar))
}

function markAvatarFailed(url: string) {
  failedAvatars.add(url)
}

function initialOf(name: string) {
  const trimmed = name.trim()
  return trimmed ? trimmed.slice(0, 1).toUpperCase() : '?'
}

function parseMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(n => Number.parseInt(n, 10))
  if (Number.isNaN(h)) return 0
  return h * 60 + (Number.isNaN(m) ? 0 : m)
}

const highlightedId = computed(() => {
  if (!props.activeTime || !props.messages.length) return null
  const targetMin = parseMinutes(props.activeTime)
  let best = props.messages[0]
  let bestDiff = Math.abs(parseMinutes(best.time) - targetMin)
  for (const msg of props.messages) {
    const diff = Math.abs(parseMinutes(msg.time) - targetMin)
    if (diff < bestDiff) {
      bestDiff = diff
      best = msg
    }
  }
  return best.id
})

function scrollToBottom(smooth = false) {
  if (!listRef.value) return
  listRef.value.scrollTo({ top: listRef.value.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
}

const lastMessageId = computed(() => props.messages.at(-1)?.id ?? '')

onMounted(() => {
  void nextTick(() => scrollToBottom(false))
})

watch(lastMessageId, (next, prev) => {
  if (!next || props.activeTime) return
  void nextTick(() => scrollToBottom(Boolean(prev)))
})

watch(highlightedId, id => {
  if (!id || !listRef.value) return
  const el = listRef.value.querySelector(`[data-msg-id="${id}"]`) as HTMLElement | null
  if (!el) return
  const top = el.offsetTop - listRef.value.clientHeight / 2 + el.clientHeight / 2
  listRef.value.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
})
</script>

<style scoped>
.preview-strip {
  flex: 0 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
  padding-bottom: var(--md-space-4);
  border-bottom: 1px solid var(--app-card-outline);
}

.preview-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
}

.preview-head-left {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.preview-title {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 600;
}

.preview-scope-chip {
  height: 22px;
  display: inline-flex;
  align-items: center;
  padding: 0 var(--md-space-2);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
}

.limit-control {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-high);
}

.limit-btn {
  position: relative;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 var(--md-space-2);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-family: var(--font-mono);
  font-weight: 500;
  white-space: nowrap;
  transition: color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .limit-btn:not(.selected):hover {
    color: var(--md-sys-color-on-surface);
  }
}

.limit-btn.selected {
  color: var(--md-sys-color-on-surface);
  font-weight: 600;
}

.limit-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-bright);
  box-shadow: var(--md-sys-elevation-soft);
}

.limit-label {
  position: relative;
  z-index: 1;
}

.preview-list {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
  max-height: clamp(260px, 36vh, 400px);
  overflow-y: auto;
  margin: 0;
  padding: 2px var(--md-space-2) 4px 0;
  list-style: none;
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline-variant) transparent;
}

.preview-row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  align-items: flex-start;
  gap: var(--md-space-2);
}

.preview-row.is-self {
  grid-template-columns: minmax(0, 1fr) 28px;
}

.preview-avatar {
  width: 28px;
  height: 28px;
  margin-top: 2px;
  border-radius: var(--md-sys-shape-corner-full);
  object-fit: cover;
}

.preview-avatar-fallback {
  display: inline-grid;
  place-items: center;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font: var(--md-sys-typescale-label-small);
  font-weight: 600;
  user-select: none;
}

.preview-avatar-fallback.is-self {
  background: var(--md-sys-color-tertiary-container);
  color: var(--md-sys-color-on-tertiary-container);
}

.preview-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.preview-row.is-self .preview-body {
  align-items: flex-end;
}

.preview-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  padding-inline: 2px;
  line-height: 1.2;
}

.preview-sender {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-small);
  font-weight: 600;
}

.preview-id,
.preview-group,
.preview-time {
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.preview-bubble {
  max-width: min(88%, 520px);
  margin: 0;
  padding: 7px var(--md-space-3);
  border-radius: var(--md-sys-shape-corner-extra-small) var(--md-sys-shape-corner-medium) var(--md-sys-shape-corner-medium) var(--md-sys-shape-corner-medium);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-body-small);
  line-height: 1.48;
  word-break: break-word;
  transition:
    background var(--md-sys-motion-duration-short3) var(--app-ease-out),
    box-shadow var(--md-sys-motion-duration-short3) var(--app-ease-out);
}

.preview-row.is-self .preview-bubble {
  border-radius: var(--md-sys-shape-corner-medium) var(--md-sys-shape-corner-extra-small) var(--md-sys-shape-corner-medium) var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-tertiary-container);
  color: var(--md-sys-color-on-tertiary-container);
}

.preview-row.is-highlighted .preview-bubble {
  box-shadow: 0 0 0 1.5px var(--app-accent);
}

@media (max-width: 640px) {
  .preview-group {
    display: none;
  }
}
</style>

<template>
  <div class="directory-picker">
    <el-popover
      :visible="open"
      :width="width"
      :show-arrow="false"
      :offset="6"
      placement="bottom-start"
      popper-class="directory-dropdown"
    >
      <template #reference>
        <div
          ref="field"
          class="directory-field el-input__wrapper"
          :class="{ 'is-focus': focused, 'is-disabled': disabled }"
          @click.self="input?.focus()"
        >
          <template v-for="value in modelValue" :key="value">
            <el-tag
              v-if="value !== editing"
              :closable="!disabled"
              disable-transitions
              :title="value"
              @mousedown.prevent
              @click="edit(value)"
              @close="remove(value)"
            >
              <button type="button" :disabled="disabled" :aria-label="'编辑 ' + value">
                {{ labels.get(directoryKey(kind, value)) || value }}
              </button>
            </el-tag>
          </template>
          <input
            :id="inputId"
            ref="input"
            v-model="query"
            class="el-input__inner"
            role="combobox"
            aria-autocomplete="list"
            :aria-expanded="open"
            :aria-controls="open ? listId : undefined"
            :aria-activedescendant="open && active >= 0 ? listId + '-' + active : undefined"
            :placeholder="hint"
            :disabled="disabled"
            :aria-invalid="!!validation"
            :aria-describedby="validation ? listId + '-error' : undefined"
            autocomplete="off"
            @focus="onFocus"
            @click="suggest"
            @input="suggest"
            @keydown="onKey"
            @blur="blur"
          />
          <template v-if="kind === 'users' && !query && !editing && !disabled && (focused || !modelValue.length)">
            <button
              v-for="instance in instances"
              :key="instance.id"
              type="button"
              class="instance"
              :title="'使用实例 ' + instance.name"
              @mousedown.prevent
              @click="useInstance(instance.id)"
            >{{ instance.id }}:</button>
          </template>
        </div>
      </template>
      <ul :id="listId" ref="list" role="listbox" class="options" @mousedown.prevent>
        <li
          v-for="(option, index) in shown"
          :id="listId + '-' + index"
          :key="option.value"
          role="option"
          :aria-selected="index === active"
          class="el-select-dropdown__item"
          :class="{ 'is-hovering': index === active }"
          @click="commit(option.value)"
        >
          <span class="option-name">{{ option.name }}</span>
          <span class="option-id">{{ option.id }}<template v-if="option.instances"> · {{ option.instances }}</template></span>
        </li>
      </ul>
    </el-popover>
    <p v-if="validation" :id="listId + '-error'" class="picker-note invalid" role="alert">{{ validation }}</p>
    <p v-else-if="focused && loading && !loaded" class="picker-note">
      正在读取{{ kind === 'users' ? '好友' : '群' }}列表…
    </p>
    <p v-else-if="focused && noteSummary" class="picker-note" :title="noteDetail">
      {{ noteSummary }}
      <button type="button" class="refresh" :disabled="loading" @mousedown.prevent @click="load(true)">刷新</button>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useId } from 'vue'
import { getAdapters, getApiErrorMessage, getDirectory, type DirectoryKind, type DirectoryResponse } from '../api'
import { directoryKey, directoryOptions, directoryMatches, updateDirectoryValues, userValue } from '../features/directory'

const props = defineProps<{
  kind: DirectoryKind
  modelValue: string[]
  inputId?: string
  placeholder?: string | null
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()

const listing = shallowRef<DirectoryResponse>({ entries: [], unavailable: [] })
const adapters = shallowRef<{ id: string; name: string }[]>([])
const loading = ref(false)
const loaded = ref(false)
const error = ref('')
const validation = ref('')
const query = ref('')
const editing = ref<string>()
const focused = ref(false)
const browsing = ref(false)
const active = ref(-1)
const field = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const list = ref<HTMLElement>()
const listId = useId()
const width = ref(0)

const options = computed(() => directoryOptions(props.kind, listing.value.entries))
const labels = computed(() => new Map(options.value.map(option => [directoryKey(props.kind, option.value), option.label])))
const unavailable = computed(() => listing.value.unavailable)
const noteSummary = computed(() => {
  const noun = props.kind === 'users' ? '好友列表' : '群列表'
  if (error.value) return `${noun}暂不可用，可直接输入。`
  if (!unavailable.value.length) return ''
  const names = unavailable.value.map(item => item.instance_name)
  const who = names.length <= 2 ? names.join('、') : `${names.slice(0, 2).join('、')} 等 ${names.length} 个实例`
  return listing.value.entries.length
    ? `部分实例暂不可读取${noun}（${who}），可直接输入。`
    : `暂无法读取${noun}（${who}），可直接输入。`
})
const noteDetail = computed(() => error.value || unavailable.value.map(item => `${item.instance_name}: ${item.reason}`).join('\n'))
const instances = computed(() => {
  const names = new Map(adapters.value.map(adapter => [adapter.id, adapter.name]))
  for (const item of [...listing.value.entries, ...unavailable.value]) names.set(item.instance, item.instance_name)
  return Array.from(names, ([id, name]) => ({ id, name }))
})
const hint = computed(() => {
  if (editing.value) return '回车确认，Esc 取消'
  if (props.modelValue.length) return ''
  if (props.placeholder) return props.placeholder
  if (props.kind === 'groups') return options.value.length ? '搜索群名或群号' : '输入群号，回车添加'
  return options.value.length ? '搜索昵称或账号' : '输入 实例ID:用户ID，回车添加'
})

const shown = computed(() => browsing.value
  ? directoryMatches(props.kind, options.value, props.modelValue, query.value)
  : [])
const open = computed(() => !props.disabled && focused.value && shown.value.length > 0)

function onFocus() {
  focused.value = true
  suggest()
  if (!loaded.value && !loading.value) void load(false)
}

function suggest() {
  validation.value = ''
  width.value = field.value?.offsetWidth ?? 0
  browsing.value = true
  active.value = -1
  if (list.value) list.value.scrollTop = 0
}

function useInstance(id: string) {
  query.value = userValue(id, '')
  input.value?.focus()
  suggest()
}

function edit(value: string) {
  if (props.disabled) return
  validation.value = ''
  editing.value = value
  query.value = value
  input.value?.focus()
  browsing.value = false
  nextTick(() => input.value?.setSelectionRange(value.length, value.length))
}

function reset() {
  validation.value = ''
  editing.value = undefined
  query.value = ''
  browsing.value = false
}

function blur() {
  focused.value = false
  reset()
}

function remove(value: string) {
  emit('update:modelValue', props.modelValue.filter(item => item !== value))
  browsing.value = false
}

function commit(value: string) {
  const result = updateDirectoryValues(props.kind, props.modelValue, editing.value, value)
  if ('error' in result) {
    validation.value = result.error
    return
  }
  emit('update:modelValue', result.values)
  reset()
}

function onKey(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    if (editing.value || browsing.value || query.value) {
      event.stopPropagation()
      reset()
    }
  } else if (event.key === 'Backspace' && !query.value && !editing.value && props.modelValue.length) {
    event.preventDefault()
    edit(props.modelValue[props.modelValue.length - 1])
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (!open.value) suggest()
    const count = shown.value.length
    if (!count) return
    event.preventDefault()
    active.value = event.key === 'ArrowDown' ? (active.value + 1) % count : active.value <= 0 ? count - 1 : active.value - 1
    list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' })
  } else if (event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()
    const text = query.value.trim()
    const selected = shown.value[active.value]
    if (selected) return commit(selected.value)
    if (!text) return
    const instance = props.kind === 'users' && instances.value.find(item => item.id.toLowerCase() === text.toLowerCase())
    if (instance) return useInstance(instance.id)
    const first = shown.value[0]
    const separator = props.kind === 'users' ? text.indexOf(':') : -1
    const term = text.slice(separator + 1).trim()
    if (!term) return
    // An explicit ID wins over a partial number match. Nicknames still resolve within the instance.
    if (separator >= 0 && first?.id.includes(term)) return commit(text)
    commit(first?.value ?? text)
  }
}

async function loadAdapters() {
  if (props.kind !== 'users') return
  // Instance IDs are available even if the adapter cannot list friends or is still fetching them.
  try {
    adapters.value = await getAdapters()
  } catch {
    // The directory also carries IDs.
  }
}

async function load(refresh = false) {
  loading.value = true
  error.value = ''
  if (refresh) void loadAdapters()
  try {
    listing.value = await getDirectory(props.kind, refresh)
    loaded.value = true
  } catch (cause) {
    error.value = getApiErrorMessage(cause, props.kind === 'users' ? '好友列表读取失败' : '群列表读取失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => { void loadAdapters() })
</script>

<style scoped>
.directory-picker {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
  width: 100%;
}

.directory-field {
  width: 100%;
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: var(--md-space-1);
  padding: var(--md-space-2) var(--md-space-4);
  border-radius: var(--md-sys-shape-corner-large) !important;
  cursor: text;
}

.directory-field.is-disabled {
  opacity: 0.6;
  cursor: default;
}

.directory-field input {
  flex: 1 1 12em;
  min-width: 0;
  height: 28px;
  font: var(--md-sys-typescale-body-medium);
  color: var(--md-sys-color-on-surface);
}

.directory-field button {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.directory-field .el-tag,
.directory-field .instance {
  max-width: 100%;
  height: 28px;
  padding: 0 var(--md-space-2);
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font: var(--md-sys-typescale-label-medium);
  cursor: pointer;
}

.directory-field .instance {
  background: var(--md-sys-color-surface-container);
  color: var(--md-sys-color-on-surface-variant);
}

.directory-field :deep(.el-tag__content),
.directory-field button,
.option-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.directory-field :deep(.el-tag__content) {
  display: flex;
}

.directory-field :deep(.el-tag__close) {
  color: inherit;
}

.picker-note {
  margin: 0;
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-body-small);
}

.picker-note.invalid {
  color: var(--md-sys-color-error);
}

.refresh {
  margin-left: var(--md-space-1);
  padding: 0;
  border: 0;
  background: none;
  color: var(--md-sys-color-primary);
  font: inherit;
  cursor: pointer;
}

.refresh:disabled {
  opacity: 0.5;
  cursor: default;
}

.options {
  max-height: 236px;
  overflow-y: auto;
  margin: 0;
  padding: var(--md-space-1) 0;
  list-style: none;
}

.option-id {
  flex: none;
  margin-left: auto;
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-body-small);
}
</style>

<style>
.directory-dropdown.el-popper {
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--md-sys-color-surface-container-lowest);
  box-shadow: var(--md-sys-elevation-popover);
}

.directory-dropdown .el-select-dropdown__item {
  display: flex;
  align-items: center;
  gap: var(--md-space-3);
  height: 36px;
  line-height: 36px;
}
</style>

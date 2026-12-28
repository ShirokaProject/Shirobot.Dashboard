<template>
  <el-dialog v-model="open" append-to-body align-center width="min(560px, 94vw)" :title="title" destroy-on-close>
    <div class="picker">
      <div class="tools">
        <code>{{ scope }}/</code>
        <button type="button" class="md-button text compact" @click="selectAll(true)">全选</button>
        <button type="button" class="md-button text compact" @click="selectAll(false)">清空</button>
      </div>
      <el-tree-v2 ref="tree" :data="roots" :default-checked-keys="initial" show-checkbox
        :height="height" :item-size="36" @check="sync"
        @node-expand="animateFolder" @node-collapse="animateFolder">
        <template #default="{ data }">
          <MdIcon :name="data.children ? 'folder' : 'description'" />
          <span class="filename" :title="data.id">{{ data.label }}</span>
          <small>{{ data.children ? data.count + ' 个文件' : formatBytes(data.bytes) }}</small>
        </template>
      </el-tree-v2>
      <span>勾选文件夹会同时选择其中的所有文件。缺少程序文件可能导致组件无法加载。</span>
    </div>
    <template #footer>
      <div class="tools">
        <span>已选 {{ checked.length }} / {{ files.length }} · {{ formatBytes(bytes) }}</span>
        <button type="button" class="md-button text" @click="open = false">取消</button>
        <button type="button" class="md-button filled" @click="apply">应用选择</button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import type { ElTreeV2 } from 'element-plus'
import type { MigrationFile } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import { formatBytes } from './migrationFiles'

const props = defineProps<{ title: string; scope: string; files: MigrationFile[]; initial: string[] }>()
const emit = defineEmits<{ apply: [paths: string[]] }>()
const open = defineModel<boolean>({ required: true })
const tree = ref<InstanceType<typeof ElTreeV2>>()
const height = Math.min(340, Math.floor(window.innerHeight * 0.4))
const checked = ref(props.initial)
const bytes = computed(() => {
  const keys = new Set(checked.value)
  return props.files.reduce((sum, file) => sum + (keys.has(file.path) ? file.bytes : 0), 0)
})

interface Node { id: string; label: string; children?: Node[]; count?: number; bytes?: number }
const roots = computed(() => {
  const nodes: Node[] = []
  const folders = new Map<string, Node>()
  for (const file of props.files) {
    const parts = file.path.split('/')
    let prefix = parts.shift() + '/'
    const label = parts.pop()!
    let children = nodes
    for (const part of parts) {
      prefix += part + '/'
      let folder = folders.get(prefix)
      if (!folder) {
        folder = { id: prefix, label: part, children: [], count: 0 }
        folders.set(prefix, folder)
        children.push(folder)
      }
      folder.count!++
      children = folder.children!
    }
    children.push({ id: file.path, label, bytes: file.bytes })
  }
  return nodes
})

// The virtual tree positions rows absolutely and removes collapsed children
// immediately. Animate only mounted rows, keeping their real positions intact.
const animations = new Set<Animation>()
function stopMotion() {
  for (const animation of animations) animation.cancel()
  animations.clear()
}
onBeforeUnmount(stopMotion)

async function animateFolder(folder: Node) {
  const root = tree.value?.$el as HTMLElement | undefined
  if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const rows = () => Array.from(root.querySelectorAll<HTMLElement>('[role="treeitem"][data-key]'))
  const before = new Map(rows().map(row => [row.dataset.key!, { row, top: row.getBoundingClientRect().top }]))
  stopMotion()
  const parent = before.get(folder.id)
  if (!parent) return
  const edge = parent.top + parent.row.offsetHeight
  const leaving = [...before].filter(([key]) => key !== folder.id && key.startsWith(folder.id))
    .map(([, item]) => ({ copy: item.row.cloneNode(true) as HTMLElement, top: item.top }))

  await nextTick()
  if (!root.isConnected) return
  function play(row: HTMLElement, frames: Keyframe[], duration: number, remove = false) {
    const animation = row.animate(frames, { duration, easing: 'cubic-bezier(0.2, 0, 0, 1)' })
    animations.add(animation)
    animation.onfinish = animation.oncancel = () => {
      animations.delete(animation)
      if (remove) row.remove()
    }
  }

  // Clip each child at the moving edge shared with the following sibling.
  const after = rows()
  const sibling = after.find(row => !row.dataset.key!.startsWith(folder.id) && (before.get(row.dataset.key!)?.top ?? 0) >= edge)
  const oldEnd = sibling ? before.get(sibling.dataset.key!)?.top : undefined
  const newEnd = sibling?.getBoundingClientRect().top
  function childFrames(y: number, height: number, opening: boolean) {
    const closed = (opening ? oldEnd : newEnd) ?? edge
    const expanded = (opening ? newEnd : oldEnd) ?? root!.getBoundingClientRect().bottom
    const clip = (end: number) => `inset(0 0 ${y + height - end}px 0)`
    const frames = [
      { opacity: 0, clipPath: clip(closed) },
      { opacity: 1, clipPath: clip(expanded) }
    ]
    return opening ? frames : frames.reverse()
  }

  const top = root.getBoundingClientRect().top
  for (const { copy, top: y } of leaving) {
    if (y >= top + root.clientHeight) continue
    copy.inert = true
    copy.removeAttribute('data-key')
    copy.setAttribute('aria-hidden', 'true')
    Object.assign(copy.style, { position: 'absolute', top: y - top + 'px', pointerEvents: 'none' })
    root.append(copy)
    play(copy, childFrames(y, copy.offsetHeight, false), 220, true)
  }

  for (const row of after) {
    const key = row.dataset.key!
    const y = row.getBoundingClientRect().top
    const previous = before.get(key)
    if (previous && Math.abs(previous.top - y) > 1) {
      play(row, [{ transform: `translateY(${previous.top - y}px)` }, { transform: 'translateY(0)' }], 220)
    } else if (!previous && key.startsWith(folder.id)) {
      play(row, childFrames(y, row.offsetHeight, true), 220)
    }
  }
}

function sync() {
  checked.value = tree.value!.getCheckedKeys(true).map(String)
}
function selectAll(all: boolean) {
  checked.value = all ? props.files.map(file => file.path) : []
  tree.value!.setCheckedKeys(checked.value)
}
function apply() {
  sync()
  emit('apply', checked.value)
  open.value = false
}
</script>

<style scoped>
.picker {
  display: grid;
  gap: 12px;
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-body-small);
}

.tools {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tools > :first-child {
  margin-right: auto;
  font-size: 13px;
}

.picker :deep(.el-tree) {
  position: relative;
  background: var(--app-inset);
  border-radius: 16px;
  overflow: hidden;
  padding-block: 6px;
}

.filename {
  flex: 1;
  margin: 0 8px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 13px;
}

small {
  margin-right: 14px;
  color: var(--app-text-muted);
}
</style>

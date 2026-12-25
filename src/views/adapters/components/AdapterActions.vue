<template>
  <section v-if="loaded && (actions.length || error)" class="adapter-actions" :class="{ 'is-compact': compact }" aria-label="适配器操作">
    <p v-if="compact && actions.length" class="adapter-actions-label">快捷操作</p>
    <p v-if="error" class="adapter-actions-error" role="alert">{{ error }}</p>
    <div :class="compact ? 'adapter-actions-stack' : 'button-group'">
      <button v-for="action in actions" :key="action.id" class="md-button tonal" :class="{ compact }" type="button"
        :disabled="busy || Boolean(running)" :title="action.description || undefined" @click="execute(action)">
        {{ running === action.id ? '执行中…' : action.label }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { apiRequest, getApiErrorMessage } from '../../../api'
import type { PluginActionDefinition, PluginActionsResponse, PluginActionResponse } from '../../../api'

const props = defineProps<{ id: string, loaded: boolean, busy: boolean, compact?: boolean }>()
const actions = ref<PluginActionDefinition[]>([])
const running = ref('')
const error = ref('')
let generation = 0
watch(() => [props.id, props.loaded], async () => {
  const current = ++generation
  actions.value = []
  error.value = ''
  if (!props.loaded) return
  try {
    const result = await apiRequest<PluginActionsResponse>(`/api/v1/adapters/${encodeURIComponent(props.id)}/actions`)
    if (current === generation) actions.value = result.actions
  } catch (cause) {
    if (current === generation) error.value = getApiErrorMessage(cause, '适配器操作失败')
  }
}, { immediate: true })

async function execute(action: PluginActionDefinition) {
  if (running.value) return
  const id = props.id
  if (action.requires_confirmation) {
    try { await ElMessageBox.confirm(action.confirmation_text || action.description || action.label, action.label) }
    catch { return }
  }
  running.value = action.id
  try {
    const result = await apiRequest<PluginActionResponse>(`/api/v1/adapters/${encodeURIComponent(id)}/actions/${encodeURIComponent(action.id)}`, { method: 'POST' })
    ElMessage({ type: result.ok ? 'success' : 'error', message: result.message })
    if (result.details) await ElMessageBox.alert(result.details, result.title || action.label)
  } catch (cause) {
    if (cause !== 'cancel' && cause !== 'close') ElMessage.error(getApiErrorMessage(cause, '适配器操作失败'))
  } finally { running.value = '' }
}
</script>

<style scoped>
.adapter-actions-label {
  margin: 0 0 var(--md-space-2);
  padding: 0 var(--md-space-2);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
}

.adapter-actions-error {
  margin: 0 0 var(--md-space-2);
  color: var(--md-sys-color-error);
  font: var(--md-sys-typescale-body-small);
}

.adapter-actions-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.adapter-actions-stack .md-button {
  width: 100%;
  justify-content: center;
  border-radius: var(--md-sys-shape-corner-full);
}

@media (max-width: 820px) {
  .adapter-actions.is-compact .adapter-actions-label {
    display: none;
  }

  .adapter-actions.is-compact .adapter-actions-stack {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .adapter-actions.is-compact .adapter-actions-stack .md-button {
    width: auto;
    flex: 1 1 0;
  }
}
</style>

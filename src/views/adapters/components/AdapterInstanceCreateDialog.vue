<template>
  <el-dialog
    :model-value="visible"
    title="添加适配器实例"
    class="plugin-upload-dialog"
    append-to-body
    align-center
    :close-on-click-modal="false"
    @update:model-value="emit('update:visible', Boolean($event))"
  >
    <p class="instance-intro">同一个适配器可以运行多个实例，例如同时登录两个 QQ 号。每个实例有自己的配置，可单独启动和停止；新实例创建后先停用，填好配置再启动。</p>
    <el-form label-position="top" class="instance-form" @submit.prevent="submit">
      <el-form-item label="实例 ID">
        <el-input :model-value="instanceId" placeholder="例如：qq-work" maxlength="64" @update:model-value="emit('update:instanceId', String($event))" />
        <p v-if="instanceIdError" class="field-error">{{ instanceIdError }}</p>
        <p class="field-hint">用于确定唯一的账号的场景，只能使用英文字母、数字、点、横线和下划线。</p>
      </el-form-item>
      <el-form-item label="显示名称">
        <el-input :model-value="instanceName" placeholder="例如：工作群机器人" maxlength="100" @update:model-value="emit('update:instanceName', String($event))" />
        <p class="field-hint">可选，在 Dashboard 和日志中代替实例 ID 显示。</p>
      </el-form-item>
    </el-form>
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <template #footer>
      <el-button :disabled="busy" @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :loading="busy" :disabled="!instanceId.trim() || Boolean(instanceIdError)" @click="submit">创建实例</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  visible: boolean
  instanceId: string
  instanceName: string
  error: string
  busy: boolean
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  'update:instanceId': [value: string]
  'update:instanceName': [value: string]
  submit: []
}>()

const instanceIdError = computed(() => {
  const id = props.instanceId.trim()
  const invalid = [...new Set(id.replace(/[A-Za-z0-9._-]/g, ''))].map(character => character === ' ' ? '空格' : character)
  return invalid.length ? `不能包含：${invalid.join(' ')}` : ''
})

function submit() {
  if (!instanceIdError.value) emit('submit')
}
</script>

<style scoped src="../../plugin/components/PluginUploadDialog.css"></style>
<style scoped>
.instance-intro {
  margin: 0 0 var(--md-space-4);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-body-medium);
}

.instance-form :deep(.el-form-item__content) {
  flex-direction: column;
  align-items: stretch;
  gap: var(--md-space-1);
}

.field-hint {
  margin: 0;
  padding-inline: var(--md-space-4);
  color: var(--app-text-muted);
  font-size: 12px;
  line-height: 18px;
}

.field-error {
  margin: 0;
  padding-inline: var(--md-space-4);
  color: var(--md-sys-color-error);
  font: var(--md-sys-typescale-body-small);
}
</style>

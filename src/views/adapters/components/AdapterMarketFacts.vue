<template>
  <div v-if="scope"><dt><MdIcon name="computer" />{{ scope.label }}</dt><dd>{{ scope.text }}</dd></div>
  <div v-if="entry?.downloadCount != null"><dt><MdIcon name="download" />下载</dt><dd>{{ entry.downloadCount.toLocaleString() }} 次</dd></div>
  <div v-if="publishedAt"><dt><MdIcon name="calendar_today" />发布</dt><dd>{{ publishedAt }}</dd></div>
  <div v-if="entry?.license"><dt><MdIcon name="balance" />许可证</dt><dd>{{ formatLicense(entry.license) }}</dd></div>
  <div v-if="entry?.compatibility && entry.compatibility !== '—'"><dt><MdIcon name="extension" />兼容要求</dt><dd class="mono">{{ entry.compatibility }}</dd></div>
  <RepositoryFact v-if="repository" :repository="repository" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AdapterMarketEntry, AdapterStatus } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import RepositoryFact from '../../plugins/components/RepositoryFact.vue'
import { adapterScope, formatAdapterDate } from '../../../features/adapters/market'
import { formatLicense } from '../../../features/plugins/formatCompatibility'
const props = defineProps<{ entry?: AdapterMarketEntry | null; installed?: AdapterStatus }>()
const repository = computed(() => props.installed?.repository || props.entry?.repository)
const scope = computed(() => {
  const item = props.installed ?? props.entry
  return item && adapterScope(item)
})
const publishedAt = computed(() => formatAdapterDate(props.entry?.publishedAt))
</script>

<style scoped src="../../plugins/components/detail.css"></style>

<style src="../../plugins/components/factRows.css"></style>

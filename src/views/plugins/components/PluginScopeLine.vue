<template>
  <PlatformLine :scope="pluginScope(plugin)">
    <span v-if="native" class="native" :title="native.systems.join(' · ')">
      <MdIcon name="memory" />Native · {{ native.summary }}
    </span>
  </PlatformLine>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { MarketplacePlugin } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import PlatformLine from '../../../components/PlatformLine.vue'
import { nativeInfo, pluginScope } from '../../../features/plugins/marketCatalog'

const props = defineProps<{ plugin: MarketplacePlugin | null }>()
const native = computed(() => nativeInfo(props.plugin))
</script>

<style scoped>
.native {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-1);
  min-width: 0;
  overflow-wrap: anywhere;
}

.native .md-icon {
  font-size: 16px;
}
</style>

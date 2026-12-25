import { computed } from 'vue'
import { adapterUpdateCount, hostUpdateCount, pluginUpdateCount } from '../features/plugins/updateCounts'
import type { Component } from 'vue'
import { Box, Connection, Document, InfoFilled, Monitor, Setting } from '@element-plus/icons-vue'

export type NavGroupKey = 'core' | 'extensions' | 'system'

export interface MenuItem {
  path: string
  label: string
  short: string
  group: NavGroupKey
  icon: Component
  /** Optional badge; leave unset unless it shows a real, live number */
  count?: number
  /** Optional text shown instead of the number */
  badgeText?: string
}

export const navGroupLabels: Record<NavGroupKey, string> = {
  core: '核心',
  extensions: '扩展',
  system: '系统与运维'
}

export const navGroupOrder: NavGroupKey[] = ['core', 'extensions', 'system']

export const menuItems: MenuItem[] = [
  {
    path: '/',
    label: '概览',
    short: '概览',
    group: 'core',
    icon: Monitor
  },
  {
    // 已安装 + 发现 (the former 插件市场) live on one page as tabs
    path: '/plugins',
    label: '插件',
    short: '插件',
    group: 'extensions',
    icon: Box
  },
  {
    // 已安装 + 发现 (the former Adapter 市场) live on one page as tabs
    path: '/adapters',
    label: '适配器',
    short: '适配器',
    group: 'extensions',
    icon: Connection
  },
  {
    path: '/config',
    label: '配置中心',
    short: '配置',
    group: 'system',
    icon: Setting
  },
  {
    path: '/logs',
    label: '运行日志',
    short: '日志',
    group: 'system',
    icon: Document
  },
  {
    path: '/about',
    label: '关于',
    short: '关于',
    group: 'system',
    icon: InfoFilled
  }
]

export const navigationItems = computed(() => menuItems.map(item => ({
  ...item,
  count: item.path === '/plugins' ? pluginUpdateCount.value
    : item.path === '/adapters' ? adapterUpdateCount.value : item.path === '/about' ? hostUpdateCount.value : item.count,
  badgeText: item.path === '/about' ? '有新版本' : item.badgeText
})))

export const navigationGroups = computed(() => navGroupOrder
  .map(key => ({
    key,
    label: navGroupLabels[key],
    items: navigationItems.value.filter(item => item.group === key)
  }))
  .filter(group => group.items.length > 0))

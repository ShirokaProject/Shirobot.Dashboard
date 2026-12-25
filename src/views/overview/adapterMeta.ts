import demoGroupAvatar from '../../assets/demo-group-avatar.jpg'
import { isDemoMode } from '../../auth/session'

export interface AdapterAccountMeta {
  name: string
  tag: string
  statusText: string
  avatar: string
}

export interface AdapterGroupMeta {
  id: string
  name: string
  avatar: string
  /** Bucket share weights (sum across all groups in all adapters = 1.0) for demo mode. */
  weights: number[]
}

const LAGRANGE_AVATAR = 'https://avatars.githubusercontent.com/u/50485602?v=4'

const DEMO_ACCOUNTS: Record<string, AdapterAccountMeta> = {
  lagrange: {
    name: '格瑞普',
    tag: '格瑞普的lagrange',
    statusText: '在线中',
    avatar: LAGRANGE_AVATAR
  }
}

const DEMO_GROUPS: Record<string, AdapterGroupMeta[]> = {
  lagrange: [
    {
      id: 'qq-g-10001',
      name: 'ShiroBot 交流群',
      avatar: demoGroupAvatar,
      weights: [0.42, 0.38, 0.45, 0.40, 0.48, 0.44, 0.46, 0.42, 0.40, 0.44, 0.48, 0.42]
    },
    {
      id: 'qq-g-10002',
      name: '插件开发讨论',
      avatar: demoGroupAvatar,
      weights: [0.28, 0.32, 0.25, 0.35, 0.22, 0.30, 0.26, 0.34, 0.30, 0.28, 0.24, 0.30]
    }
  ],
  telegram: [
    {
      id: 'tg-g-20001',
      name: 'ShiroBot Channel',
      avatar: demoGroupAvatar,
      weights: [0.18, 0.16, 0.18, 0.14, 0.18, 0.16, 0.16, 0.14, 0.18, 0.16, 0.18, 0.16]
    },
    {
      id: 'tg-g-20002',
      name: 'Telegram 测试群',
      avatar: demoGroupAvatar,
      weights: [0.12, 0.14, 0.12, 0.11, 0.12, 0.10, 0.12, 0.10, 0.12, 0.12, 0.10, 0.12]
    }
  ]
}

export function getAdapterAccountMeta(adapterId: string): AdapterAccountMeta | null {
  if (!isDemoMode()) return null
  return DEMO_ACCOUNTS[adapterId] ?? null
}

export function getAdapterGroups(adapterId: string): AdapterGroupMeta[] {
  if (!isDemoMode()) return []
  return DEMO_GROUPS[adapterId] ?? []
}

export interface DemoMessageItem {
  id: string
  sender: string
  senderId: string
  avatar: string
  time: string
  content: string
  groupName: string
  adapterId: string
  groupId: string
  /** True when sent by the host bot account (rendered on the right side). */
  self?: boolean
}

const DEMO_MESSAGES: DemoMessageItem[] = [
  { id: 'm1', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Mika', senderId: '10023481', avatar: demoGroupAvatar, time: '22:54', content: '晚上好呀，今天群里好热闹！' },
  { id: 'm2', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: '格瑞普', senderId: '50485602', avatar: LAGRANGE_AVATAR, time: '22:20', content: '刚把 Dashboard 概览页的折线图联动做好。', self: true },
  { id: 'm3', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Rin', senderId: '55102938', avatar: demoGroupAvatar, time: '21:48', content: '这个无消息时段灰掉的设计很直观！' },
  { id: 'm4', adapterId: 'lagrange', groupId: 'qq-g-10002', groupName: '插件开发讨论', sender: 'Kuro', senderId: '20491822', avatar: demoGroupAvatar, time: '21:05', content: 'MyParser 1.1.0 增加了视频号解析支持。' },
  { id: 'm5', adapterId: 'lagrange', groupId: 'qq-g-10002', groupName: '插件开发讨论', sender: 'Shiro', senderId: '30918475', avatar: demoGroupAvatar, time: '20:32', content: 'AIChat 需要先在配置中心填写 API 密钥。' },
  { id: 'm6', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Nana', senderId: '41209833', avatar: demoGroupAvatar, time: '19:46', content: '刚试了一下浅色和墨色暗色模式，对比度很舒服。' },
  { id: 'm7', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: '格瑞普', senderId: '50485602', avatar: LAGRANGE_AVATAR, time: '19:12', content: '字体也换成了压缩后的 Maple Mono，体积小了很多。', self: true },
  { id: 'm8', adapterId: 'telegram', groupId: 'tg-g-20001', groupName: 'ShiroBot Channel', sender: 'Release Bot', senderId: 'tg_release_bot', avatar: demoGroupAvatar, time: '18:38', content: 'v0.9.5 预发布版本已推送到 GitHub Releases。' },
  { id: 'm9', adapterId: 'lagrange', groupId: 'qq-g-10002', groupName: '插件开发讨论', sender: 'Sora', senderId: '66291044', avatar: demoGroupAvatar, time: '17:55', content: '有人测试过 .NET 10 下热重载的耗时吗？' },
  { id: 'm10', adapterId: 'lagrange', groupId: 'qq-g-10002', groupName: '插件开发讨论', sender: '格瑞普', senderId: '50485602', avatar: LAGRANGE_AVATAR, time: '17:28', content: '实测平均 18–42ms，基本无感。', self: true },
  { id: 'm11', adapterId: 'telegram', groupId: 'tg-g-20002', groupName: 'Telegram 测试群', sender: 'Alex', senderId: 'alex_dev', avatar: demoGroupAvatar, time: '16:45', content: '/status 当前运行时 .NET 10.0.0，内存 84 MB。' },
  { id: 'm12', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Mika', senderId: '10023481', avatar: demoGroupAvatar, time: '15:52', content: '这个内存占用真的好低。' },
  { id: 'm13', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Rin', senderId: '55102938', avatar: demoGroupAvatar, time: '14:40', content: '下午 2 点是今天的群消息高峰！' },
  { id: 'm14', adapterId: 'lagrange', groupId: 'qq-g-10002', groupName: '插件开发讨论', sender: 'Kuro', senderId: '20491822', avatar: demoGroupAvatar, time: '13:55', content: '顺便问一下 SDK ABI 1.1.0.0 兼容旧插件吗？' },
  { id: 'm15', adapterId: 'lagrange', groupId: 'qq-g-10002', groupName: '插件开发讨论', sender: '格瑞普', senderId: '50485602', avatar: LAGRANGE_AVATAR, time: '13:18', content: '兼容的，只要重新加载即可生效。', self: true },
  { id: 'm16', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Nana', senderId: '41209833', avatar: demoGroupAvatar, time: '12:30', content: '午饭时间到～' },
  { id: 'm17', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Mika', senderId: '10023481', avatar: demoGroupAvatar, time: '11:48', content: '中午大家都在聊新插件。' },
  { id: 'm18', adapterId: 'lagrange', groupId: 'qq-g-10002', groupName: '插件开发讨论', sender: 'Shiro', senderId: '30918475', avatar: demoGroupAvatar, time: '10:52', content: '顺手提交了一个文档修正 PR。' },
  { id: 'm19', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: '格瑞普', senderId: '50485602', avatar: LAGRANGE_AVATAR, time: '10:15', content: '收到，下午合并进去！', self: true },
  { id: 'm20', adapterId: 'telegram', groupId: 'tg-g-20001', groupName: 'ShiroBot Channel', sender: 'Release Bot', senderId: 'tg_release_bot', avatar: demoGroupAvatar, time: '09:20', content: '自动检查更新任务完成：1 个适配器可更新。' },
  { id: 'm21', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Sora', senderId: '66291044', avatar: demoGroupAvatar, time: '08:40', content: '刚拉了最新源码本地跑起来，丝滑。' },
  { id: 'm22', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Nana', senderId: '41209833', avatar: demoGroupAvatar, time: '07:55', content: '早安！机器人一整晚都很稳定。' },
  { id: 'm23', adapterId: 'telegram', groupId: 'tg-g-20002', groupName: 'Telegram 测试群', sender: 'Alex', senderId: 'alex_dev', avatar: demoGroupAvatar, time: '06:48', content: '/ping pong (21ms)' },
  { id: 'm24', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: '格瑞普', senderId: '50485602', avatar: LAGRANGE_AVATAR, time: '06:10', content: '早安，开启新的一天！', self: true },
  { id: 'm25', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: 'Mika', senderId: '10023481', avatar: demoGroupAvatar, time: '01:28', content: '晚安各位，凌晨 2–6 点没人说话啦～' },
  { id: 'm26', adapterId: 'lagrange', groupId: 'qq-g-10001', groupName: 'ShiroBot 交流群', sender: '格瑞普', senderId: '50485602', avatar: LAGRANGE_AVATAR, time: '00:12', content: '新的一天开始了，日志已自动轮转。', self: true }
]

export function getDemoMessages(adapterId: 'all' | string, groupId: string | null): DemoMessageItem[] {
  if (!isDemoMode()) return []
  if (adapterId === 'all') return DEMO_MESSAGES
  if (groupId) return DEMO_MESSAGES.filter(item => item.adapterId === adapterId && item.groupId === groupId)
  return DEMO_MESSAGES.filter(item => item.adapterId === adapterId)
}

export function scaleBucketCount(totalCount: number, weights: number[], bucketIndex: number) {
  const weight = weights[bucketIndex % weights.length] ?? 0
  return Math.round(totalCount * weight)
}

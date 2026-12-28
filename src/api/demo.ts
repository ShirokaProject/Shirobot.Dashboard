import type { AdapterMarketEntry, AdapterStatus, ModelInfo } from './adapters/adapters'
import type { AppConfigData, AppConfigResponse } from './config/config'
import type { LogEntry, LogSourceInfo, LogStreamMessage, RuntimeLogsResponse } from './logs/logs'
import type { OverviewResponse } from './overview/overview'
import type { PluginMarketResponse } from './pluginMarket/pluginMarket'
import type { PluginConfigResponse } from './plugins/config'
import type { BackendPlugin, PluginActionDefinition, PluginListeners, PluginUploadParsedResponse, PluginUploadResponse } from './plugins/plugins'
import type { RuntimeLog } from '../features/logs/types'

const demoOverview: OverviewResponse = {
  runtime: {
    mode: 'native',
    os: 'Debian GNU/Linux 12 (bookworm)',
    arch: 'x64',
    version_tag: 'v0.9.3',
    framework: '.NET 10.0.0',
    memory_bytes: 84 * 1024 * 1024,
    gc_heap_bytes: 32 * 1024 * 1024,
    build_time: '2026-09-28T06:12:00Z'
  },
  bot_version: 'v0.9.3',
  sdk_abi_version: '1.1.0.0',
  uptime_seconds: 130320,
  plugins_count: 12,
  models_count: 3,
  adapter: 'Lagrange V2',
  adapter_status: 'connected',
  message_count: 1200,
  message_freq: [
    { start_time: '00:00', end_time: '02:00', count: 24 },
    { start_time: '02:00', end_time: '04:00', count: 0 },
    { start_time: '04:00', end_time: '06:00', count: 0 },
    { start_time: '06:00', end_time: '08:00', count: 52 },
    { start_time: '08:00', end_time: '10:00', count: 46 },
    { start_time: '10:00', end_time: '12:00', count: 78 },
    { start_time: '12:00', end_time: '14:00', count: 62 },
    { start_time: '14:00', end_time: '16:00', count: 84 },
    { start_time: '16:00', end_time: '18:00', count: 54 },
    { start_time: '18:00', end_time: '20:00', count: 66 },
    { start_time: '20:00', end_time: '22:00', count: 72 },
    { start_time: '22:00', end_time: '24:00', count: 58 }
  ],
  latest_error: {
    source: 'AIChat',
    message: '演示模式：未配置 OpenAI-compatible 服务密钥，请前往插件配置填写。',
    time: '2026-12-24 07:12'
  },
  health_status: '正常',
  events: [
    { message: '演示：Lagrange V2 连接成功', time: '12:04', level: 'info' },
    { message: '演示：MyParser 插件完成热更新', time: '11:40', level: 'info' },
    { message: '演示：ShiroStatus 状态缓存刷新', time: '10:18', level: 'info' },
    { message: '演示：Github 预览插件已停用', time: '09:52', level: 'warning' }
  ]
}

let demoAdapter: AdapterStatus = {
  loaded: true,
  id: 'lagrange',
  name: 'Lagrange V2',
  version: '0.2.0',
  platform: 'qq',
  assemblyPath: '/opt/shirobot/adapters/ShiroBot.LagrangeAdapter/ShiroBot.LagrangeAdapter.dll',
  description: '基于 Lagrange.Core V2 的进程内 QQ 适配器，支持多实例、扫码与保存会话快速登录。',
  error: null,
  restartRequired: false,
  rollback: null
}

const demoAdapters: AdapterStatus[] = [demoAdapter, {
  id: 'telegram', name: 'TgOfficialAdapter', version: '0.1.0', platform: 'telegram', loaded: false,
  assemblyPath: '/opt/shirobot/adapters/TgOfficialAdapter/TgOfficialAdapter.dll', description: '接入 Telegram 机器人，支持收发消息和媒体、按钮与群组管理。', error: null, restartRequired: false, rollback: null
}]

const demoAdapterPackages: AdapterStatus[] = demoAdapters.map(item => ({ ...item, packageId: item.packageId || item.id, enabled: true }))

const demoAdapterMarket: AdapterMarketEntry[] = [
  { id: 'milky', name: 'Milky', version: '0.2.0', platform: 'qq', description: '基于 Milky 协议的 QQ 平台连接适配器。', repository: 'ShirokaProject/Shirobot.Adapter.Milky', authors: ['ShirokaProject'], downloadCount: 6800, installedVersion: null, health: 'available', asset: { url: 'https://github.com/ShirokaProject/Shirobot.Adapter.Milky/releases/latest', name: 'Shirobot.Adapter.Milky.zip', digest: `sha256:${'3'.repeat(64)}`, size: 220000 } },
  { id: 'qq-official', name: 'QQ 官方机器人', version: '0.2.0', platform: 'qq-official', description: '基于 QQ Bot OpenAPI v2 接入 QQ 官方机器人，支持群聊与私聊消息、Markdown 与按钮。', repository: 'ShirokaProject/Shirobot.Adapter.QQPlatform', authors: ['ShirokaProject'], downloadCount: 5400, installedVersion: null, health: 'available', asset: { url: 'https://github.com/ShirokaProject/Shirobot.Adapter.QQPlatform/releases/latest', name: 'ShiroBot.Adapter.QQPlatform.dll', digest: `sha256:${'2'.repeat(64)}`, size: 185000 } },
  { id: 'lagrange', name: 'Lagrange V2', version: '0.3.0', platform: 'qq', description: '基于 Lagrange.Core V2 的进程内 QQ 适配器，支持多实例、扫码、账号密码和保存会话快速登录。', repository: 'ShirokaProject/ShiroBot.LagrangeAdapter', authors: ['ShirokaProject'], downloadCount: 12400, installedVersion: '0.2.0', health: 'available', asset: { url: 'https://github.com/ShirokaProject/ShiroBot.LagrangeAdapter/releases/latest', name: 'ShiroBot.LagrangeAdapter.zip', digest: `sha256:${'4'.repeat(64)}`, size: 256000 } },
  { id: 'telegram', name: 'TgOfficialAdapter', version: '0.1.0', platform: 'telegram', description: '接入 Telegram 机器人，支持收发消息和媒体、使用按钮、管理群组。', repository: 'ShirokaProject/TgOfficialAdapter', authors: ['ShirokaProject'], downloadCount: 4600, installedVersion: '0.1.0', health: 'available', asset: { url: 'https://github.com/ShirokaProject/TgOfficialAdapter/releases/latest', name: 'TgOfficialAdapter.zip', digest: `sha256:${'5'.repeat(64)}`, size: 198000 } },
  { id: 'telegram-user', name: 'TgUserAdapter', version: '0.1.0', platform: 'telegram', description: '通过 MTProto 接入 Telegram 个人账号，支持收发消息、媒体与查询会话历史。', repository: 'ShirokaProject/TgUserAdapter', authors: ['ShirokaProject'], downloadCount: 2300, installedVersion: null, health: 'available', asset: { url: 'https://github.com/ShirokaProject/TgUserAdapter/releases/latest', name: 'TgUserAdapter.zip', digest: `sha256:${'6'.repeat(64)}`, size: 210000 } }
]
const demoPendingAdapterInstalls = new Map<string, AdapterStatus>()

const demoAdapterConfig: { config: PluginConfigResponse['config']; schema: NonNullable<PluginConfigResponse['schema']> } = {
  config: {
    ws_url: 'ws://127.0.0.1:3001',
    access_token: '',
    reconnect_interval: 5,
    heartbeat: true,
    message_format: 0
  },
  schema: [
    { key: 'ws_url', label: '【连接】WebSocket 地址', type: 'string', description: 'OneBot 实现端的正向 WebSocket 地址。', placeholder: 'ws://127.0.0.1:3001', options: [], min: null, max: null },
    { key: 'access_token', label: '【连接】Access Token', type: 'string', description: '与实现端一致的鉴权令牌，未启用鉴权时留空。', placeholder: null, options: [], min: null, max: null },
    { key: 'reconnect_interval', label: '【连接】重连间隔（秒）', type: 'number', description: '连接断开后重试的间隔。', placeholder: null, options: [], min: 1, max: 300 },
    { key: 'heartbeat', label: '【行为】心跳检测', type: 'boolean', description: '定期检查连接是否存活，异常时自动重连。', placeholder: null, options: [], min: null, max: null },
    { key: 'message_format', label: '【行为】消息格式', type: 'number', description: '上报消息格式：0=数组，1=CQ 码。', placeholder: null, options: [], min: 0, max: 1 }
  ]
}

const demoModels: ModelInfo[] = [
  {
    id: 'shirobot.model.discord',
    version: '0.9.2',
    assembly: 'ShiroBot.Model.Discord',
    path: null,
    source: 'built_in',
    reloadable: false
  },
  {
    id: 'shirobot.model.qq',
    version: '0.9.2',
    assembly: 'ShiroBot.Model.QQ',
    path: null,
    source: 'built_in',
    reloadable: false
  },
  {
    id: 'shirobot.model.telegram',
    version: '0.9.2',
    assembly: 'ShiroBot.Model.Telegram',
    path: null,
    source: 'built_in',
    reloadable: false
  }
]

const demoPlugins: BackendPlugin[] = [
  {
    id: 'my-parser',
    name: 'MyParser',
    author: 'greepar',
    repo: 'ShirokaProject/Shirobot.Plugin.MyParser',
    version: '1.0.0',
    latestVersion: '1.1.0',
    status: 'enabled',
    hasUpdate: true,
    category: 'media',
    description: '解析哔哩哔哩、抖音、小红书、微信视频号、网易云音乐等平台链接并生成聊天预览。',
    permissions: ['读取消息', '发送消息'],
    history: [
      { version: '1.0.0', date: '2026-10-01' },
      { version: '0.9.0', date: '2026-09-18' }
    ]
  },
  {
    id: 'shiro-status',
    name: 'ShiroStatus',
    author: 'ShirokaProject',
    repo: 'ShirokaProject/Shirobot.Plugin.ShiroStatus',
    version: '1.2.1',
    latestVersion: '1.2.1',
    status: 'enabled',
    hasUpdate: false,
    category: 'utility',
    description: '查询机器人运行状态、系统资源与已加载模块信息。',
    permissions: ['读取状态', '发送消息'],
    history: [
      { version: '1.2.1', date: '2026-10-10' },
      { version: '1.2.0', date: '2026-09-29' }
    ]
  },
  {
    id: 'github-view',
    name: 'Github 预览插件',
    author: 'greepar',
    repo: 'greepar/ShiroBot.Plugin.GithubView',
    version: '0.9.0',
    latestVersion: '1.0.0',
    status: 'disabled',
    hasUpdate: true,
    category: 'render',
    description: '解析 GitHub 仓库链接并渲染相关信息卡片。',
    permissions: ['读取消息', '发送消息'],
    history: [
      { version: '0.9.0', date: '2026-09-20' },
      { version: '0.8.2', date: '2026-09-01' }
    ]
  },
  {
    id: 'ai-chat',
    name: 'AIChat',
    author: 'greepar',
    repo: 'ShirokaProject/Shirobot.Plugin.AIChat',
    version: '0.6.0',
    latestVersion: '0.6.0',
    status: 'error',
    hasUpdate: false,
    category: 'ai',
    description: '支持 OpenAI-compatible 服务、多模型、共享上下文、图片与文件输入和网络搜索的 AI 聊天插件。',
    errorMessage: '演示错误：请配置 OpenAI-compatible 服务密钥。',
    permissions: ['读取消息', '发送消息', '访问外部 API'],
    history: [
      { version: '0.6.0', date: '2026-10-05' },
      { version: '0.5.2', date: '2026-09-22' }
    ]
  }
]

const demoConfig: AppConfigResponse = {
  schema: [
    { key: 'enable_log', label: '输出日志', type: 'boolean', description: '是否在终端输出普通日志；Dashboard 和本地保存单独工作。', group_id: 'runtime', group_label: '运行时', group_icon: 'settings', group_description: '运行时行为与日志设置。', group_order: 10, order: 20 },
    { key: 'logs', label: '本地日志', type: 'section', group_id: 'logs', group_label: '日志', group_icon: 'folder', group_description: '本地日志保存与自动清理。', group_order: 15, order: 30,
      fields: [
        { key: 'save_to_file', label: '保存日志到本地', type: 'boolean', default_value: true, description: '默认开启。写入运行目录 logs 文件夹，历史从文件读取，不再保留内存历史副本。修改即时生效。', order: 30 },
        { key: 'retention_days', label: '日志保留天数', type: 'integer', default_value: 3, min: 1, max: 3650, description: '默认保留最近 3 个自然日（含今天），自动清理过期文件。', order: 40 }
      ] },
    { key: 'disable_console_input', label: '禁用控制台输入', type: 'boolean', description: '关闭交互式控制台输入。', group_id: 'runtime', group_label: '运行时', group_icon: 'settings', group_description: '运行时行为与日志设置。', group_order: 10, order: 30 },
    { key: 'github_proxy', label: 'GitHub 代理', type: 'string', description: '下载 GitHub 资源时使用的代理前缀。', group_id: 'updates', group_label: '更新与主题', group_icon: 'download', group_description: '主程序更新来源和主题设置。', group_order: 20, order: 10 },
    { key: 'host_update_repository', label: '宿主更新仓库', type: 'string', description: '格式为 owner/repository。', group_id: 'updates', group_label: '更新与主题', group_order: 20, order: 20 },
    {
      key: 'update', label: '自动更新', type: 'section', group_id: 'auto_update', group_label: '自动更新', group_icon: 'refresh', group_description: '每天定时更新插件、适配器和主程序。', group_order: 25, order: 10,
      fields: [
        { key: 'host', label: '自动更新主程序', type: 'boolean', description: '每天在设定时间更新主程序；新版本先试运行，替换后自动重启。', order: 10 },
        { key: 'plugins', label: '自动更新插件', type: 'boolean', description: '每天在设定时间自动更新配置了 GitHub 仓库的已加载插件。', order: 20 },
        { key: 'exclude_plugins', label: '不自动更新的插件', type: 'array', item_type: 'string', description: '不参与自动更新的插件 ID，例如自己修改过、想停留在当前版本的插件。', order: 30 },
        { key: 'adapters', label: '自动更新适配器', type: 'boolean', description: '每天在设定时间从适配器市场更新已安装的适配器包。', order: 40 },
        { key: 'exclude_adapters', label: '不自动更新的适配器', type: 'array', item_type: 'string', description: '不参与自动更新的适配器包 ID。', order: 50 },
        { key: 'skip_major', label: '跳过大版本更新', type: 'boolean', description: '主版本号变化（如 1.x → 2.0）时不自动更新，只通知 Owner 手动更新；无法识别版本号时照常更新。', order: 60 },
        { key: 'time', label: '自动更新时间', type: 'string', description: '自动更新的执行时间，格式 HH:mm，使用宿主所在系统的本地时区。', order: 70 },
        { key: 'restart_on_pending', label: '热更新失败时自动重启', type: 'boolean', description: '自动更新时插件或适配器无法热替换（新版本已暂存，等待重启）时，自动重启宿主完成更新。', order: 80 }
      ]
    },
    { key: 'avalonia_theme', label: '宿主主题', type: 'string', description: 'Avalonia 宿主主题。', options: ['Light', 'Dark', 'Auto'], group_id: 'updates', group_label: '更新与主题', group_order: 20, order: 30 },
    { key: 'owner_list', label: 'Owner 列表', type: 'users', item_type: 'string', description: '所有者账号列表。', group_id: 'permissions', group_label: '权限', group_icon: 'shield', group_description: '定义供插件权限检查使用的账号列表。', group_order: 30, order: 10 },
    { key: 'owner_notifications', label: '推送 Owner 通知', type: 'boolean', description: '私聊推送重要信息给 Owner：自动更新结果、更新失败、需要重启或手动操作、新设备登录等；待确认的更新可直接回复消息确认或取消。关闭后下面各项都不推送。', group_id: 'notifications', group_label: '通知', group_icon: 'notifications', group_description: '私聊推送给 Owner 的消息；Owner 需要在已启动的适配器实例上。', group_order: 28, order: 10 },
    {
      key: 'notifications', label: '通知类别', type: 'section', description: '按类别选择推送给 Owner 的通知。', group_id: 'notifications', group_label: '通知', group_order: 28, order: 20,
      fields: [
        { key: 'host_updates', label: '主程序更新', type: 'boolean', description: '发现主程序新版本、主程序自动更新的结果，以及更新后重启的情况。', order: 10 },
        { key: 'plugin_updates', label: '插件更新', type: 'boolean', description: '发现插件新版本、插件自动更新的结果，以及需要重启才能完成的插件更新。', order: 20 },
        { key: 'adapter_updates', label: '适配器更新', type: 'boolean', description: '适配器自动更新的结果，以及需要重启才能完成的适配器更新。', order: 30 },
        { key: 'new_logins', label: '新设备登录', type: 'boolean', description: '从没登录过的设备（IP 与浏览器组合）用 API 密钥登录 Dashboard 或调用 API 时通知。', order: 40 }
      ]
    },
    { key: 'admin_list', label: 'Admin 列表', type: 'users', item_type: 'string', description: '管理员账号列表。', group_id: 'permissions', group_label: '权限', group_order: 30, order: 20 },
    {
      key: 'plugin_routes', label: '插件路由', type: 'section', group_id: 'permissions', group_label: '权限', group_order: 30,
      fields: [{ key: 'default', label: '默认插件路由', type: 'section', fields: [
        { key: 'mode', label: '默认路由模式', type: 'string', options: ['blacklist', 'whitelist'], description: 'blacklist：除列表中的群外全部允许；whitelist：仅允许列表中的群。', order: 30 },
        { key: 'groups', label: '默认路由群组', type: 'array', item_type: 'string', description: '黑名单为空时允许所有群，白名单为空时不允许任何群。', order: 40 }
      ] },
        { key: 'message_prefix', label: '消息触发前缀', type: 'prefixes', description: '群聊和私聊命令的触发前缀，区分大小写；可设置多个，带上任意一个即可触发；留空不限制。设置后，精确／前缀命令路由要求带前缀，带前缀的消息去掉前缀后交给插件；@ 机器人、整条消息监听和自定义判断（如链接解析）不要求前缀，但带前缀时收到的也是去掉前缀后的内容。插件单独设为“要求前缀”后，没带前缀的消息一律不交给它。', order: 11 }
      ]
    },
    {
      key: 'api', label: 'HTTP API', type: 'section', group_id: 'api', group_label: 'API', group_icon: 'code', group_description: 'Dashboard 和外部工具访问主程序的 HTTP API。', group_order: 40,
      fields: [
        { key: 'enable', label: '启用 API', type: 'boolean', description: '允许 Dashboard 和外部工具访问主程序。', order: 10 },
        { key: 'listen_urls', label: '监听地址', type: 'array', item_type: 'string', description: 'API 服务监听的地址列表。', order: 20 },
        { key: 'public_base_url', label: '公开访问地址', type: 'string', description: '反向代理后的外部基础 URL。', order: 30 },
        { key: 'ban_enabled', label: '错误密钥封禁', type: 'boolean', description: '同一 IP 多次使用错误的 API 密钥后暂时拒绝它的所有 API 请求，防止暴力猜测密钥；没带密钥的请求不计入。修改即时生效。', order: 40 },
        { key: 'ban_max_failures', label: '封禁前允许错误次数', type: 'integer', description: '在统计时间内错误多少次后封禁。', min: 1, max: 1000, order: 41 },
        { key: 'ban_find_minutes', label: '统计时间（分钟）', type: 'integer', description: '统计错误次数的时间窗口（分钟）。', min: 1, max: 1440, order: 42 },
        { key: 'ban_minutes', label: '封禁时长（分钟）', type: 'integer', description: '封禁持续多久（分钟）。宿主重启后封禁解除；也可在控制台执行 api unban。', min: 1, max: 525600, order: 43 },
        { key: 'ban_ignore', label: '不封禁的地址', type: 'array', item_type: 'string', description: '从不封禁的 IP 或网段（CIDR，例如 192.168.1.0/24）。', order: 44 },
        { key: 'trusted_proxies', label: '可信反向代理', type: 'array', item_type: 'string', description: '请求来自这些地址时，按 X-Forwarded-For 识别真实客户端 IP。', order: 45 },
        {
          key: 'auth', label: '身份验证', type: 'section', fields: [
            { key: 'enable', label: '启用认证', type: 'boolean', description: '访问 API 时要求 Bearer 令牌。', order: 10 },
            { key: 'key', label: '访问令牌', type: 'password', description: '客户端访问 API 使用的密钥。', order: 20 }
          ]
        }
      ]
    }
  ],
  config: {
    protocols: [],
    enable_log: true,
    logs: { save_to_file: true, retention_days: 3 },
    showid: false,
    disable_console_input: false,
    github_proxy: 'https://gh-proxy.com/',
    host_update_repository: 'ShirokaProject/ShiroBot',
    update: {
      host: false,
      plugins: false,
      exclude_plugins: [],
      adapters: false,
      exclude_adapters: [],
      skip_major: true,
      time: '02:00',
      restart_on_pending: true
    },
    avalonia_theme: 'Light',
    owner_list: ['milky-main:1034028486'],
    owner_notifications: true,
    notifications: { host_updates: true, plugin_updates: true, adapter_updates: true, new_logins: true },
    admin_list: [],
    plugin_routes: { default: { mode: 'blacklist', groups: [] }, message_prefix: '' },
    api: {
      enable: true,
      listen_urls: ['http://localhost:8080'],
      public_base_url: '',
      ban_enabled: true,
      ban_max_failures: 5,
      ban_find_minutes: 10,
      ban_minutes: 30,
      ban_ignore: ['127.0.0.1', '::1'],
      trusted_proxies: ['127.0.0.1', '::1'],
      auth: { enable: true, key: 'xxx' }
    }
  }
}

const demoPluginConfig: PluginConfigResponse = {
  plugin_id: 'JmParser',
  config: {
    dev_mode: false,
    send_cover: true,
    proxy: '',
    output_mode: 'file',
    video_segment_protocol: 1,
    max_video_mb: 1024,
    prefer_codec: 0,
    delete_after_minutes: 60,
    max_concurrency: 16
  },
  // Mirrors a real plugin's schema: 【group】 label prefixes and enum-style number descriptions.
  schema: [
    { key: 'dev_mode', label: '【通用设置】开发模式', type: 'boolean', description: '启用后只解析并发送文本/卡片，不下载或发送视频。', placeholder: null, options: [], min: null, max: null },
    { key: 'send_cover', label: '【通用设置】发送封面（总开关）', type: 'boolean', description: '是否发送各平台封面图片和封面卡片，不影响正文图片。', placeholder: null, options: [], min: null, max: null },
    { key: 'proxy', label: '【通用设置】代理地址', type: 'string', description: '下载请求使用的代理地址，留空表示直连。', placeholder: 'http://127.0.0.1:7890', options: [], min: null, max: null },
    { key: 'output_mode', label: '【通用设置】输出模式', type: 'select', description: 'file 上传文件，url 发送临时预览链接，both 两者都发送。', placeholder: null, options: ['file', 'url', 'both'], min: null, max: null },
    { key: 'video_segment_protocol', label: '【视频】VideoSegment 协议', type: 'number', description: 'VideoSegment 发送 URI 协议：0=Base64，1=File（默认），2=Http。', placeholder: null, options: [], min: 0, max: 2 },
    { key: 'max_video_mb', label: '【视频】最大视频下载 MB', type: 'number', description: '单个视频最大下载大小，单位 MB。', placeholder: null, options: [], min: 1, max: 4096 },
    { key: 'prefer_codec', label: '【视频】优先视频编码', type: 'number', description: '优先视频编码：0=H265，1=H264，2=AV1。', placeholder: null, options: [], min: 0, max: 2 },
    { key: 'delete_after_minutes', label: '【任务】删除等待分钟', type: 'number', description: '生成文件保留时间。', placeholder: null, options: [], min: 1, max: 1440 },
    { key: 'max_concurrency', label: '【任务】最大并发', type: 'number', description: '同时处理的最大任务数量。', placeholder: null, options: [], min: 1, max: 64 }
  ],
  routes: {
    configured: false,
    mode: 'default',
    groups: [],
    effective_mode: 'blacklist',
    effective_groups: [],
    default_mode: 'blacklist',
    default_groups: [],
    priority: 2,
    priority_configured: false,
    declared_priority: 2,
    prefix_mode: 'default',
    custom_prefix: '',
    effective_prefix: '',
    message_prefix: '',
    default_require_prefix: false,
    effective_require_prefix: false
  }
}

function updateDemoPrefix() {
  const config = demoConfig.config.plugin_routes as { message_prefix?: string }
  const routes = demoPluginConfig.routes
  routes.message_prefix = config.message_prefix ?? ''
  routes.default_require_prefix = Boolean(routes.message_prefix.trim())
  routes.effective_prefix = routes.prefix_mode === 'required' && routes.custom_prefix?.trim()
    ? routes.custom_prefix : routes.message_prefix
  routes.effective_require_prefix = Boolean(routes.effective_prefix.trim()) &&
    (routes.prefix_mode === 'required' || (routes.prefix_mode !== 'disabled' && routes.default_require_prefix))
}

const demoLogs: RuntimeLog[] = [
  {
    id: 1,
    kind: 'system',
    level: 'INFO',
    time: '22:37:31',
    source: 'Plugin Loader',
    message: '演示：Echo v1.0.0 loaded in 42ms.',
    raw: '[22:37:31] [Plugin Loader] 演示：Echo v1.0.0 loaded in 42ms.',
    traceId: 'demo-pl-93a21c'
  },
  {
    id: 2,
    kind: 'message',
    level: 'INFO',
    time: '22:37:39',
    source: 'OneBot v11',
    groupName: '示例群聊',
    groupId: '100000001',
    userId: '200000001',
    message: '你好，Shirobot',
    raw: '[22:37:39] 收到群消息 示例群聊(100000001) 200000001发送: 你好，Shirobot',
    traceId: 'demo-ob-37f39a'
  },
  {
    id: 3,
    kind: 'plugin',
    level: 'WARN',
    time: '22:38:31',
    source: 'Schedule Plugin',
    message: '演示：heartbeat task delayed by 132ms.',
    raw: '[22:38:31] [Schedule Plugin] 演示：heartbeat task delayed by 132ms.',
    traceId: 'demo-sc-02cafe'
  },
  {
    id: 4,
    kind: 'plugin',
    level: 'ERROR',
    time: '22:43:31',
    source: 'AI Chat Plugin',
    message: '演示：API key missing: please configure provider credentials.',
    raw: '[22:43:31] [AI Chat Plugin] 演示：API key missing: please configure provider credentials.',
    traceId: 'demo-ai-9bb210'
  }
]

const demoLogRuns = (() => {
  const todayDate = new Date()
  const yesterdayDate = new Date(todayDate)
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  const twoDaysDate = new Date(todayDate)
  twoDaysDate.setDate(twoDaysDate.getDate() - 2)
  const today = todayDate.toISOString().slice(0, 10)
  const yesterday = yesterdayDate.toISOString().slice(0, 10)
  const twoDays = twoDaysDate.toISOString().slice(0, 10)
  return [
    { id: 'latest', active: true, date: today, sequence: null, started_at: `${today} 15:32:46`, last_at: `${today} 15:36:12`, bytes: 18432, label: '当前运行' },
    { id: `${today.replace(/-/g, '')}-2`, active: false, date: today, sequence: 2, started_at: `${today} 11:04:12`, last_at: `${today} 14:52:38`, bytes: 42180, label: `${today} #2` },
    { id: `${today.replace(/-/g, '')}-1`, active: false, date: today, sequence: 1, started_at: `${today} 08:15:03`, last_at: `${today} 10:58:44`, bytes: 29440, label: `${today} #1` },
    { id: `${yesterday.replace(/-/g, '')}-2`, active: false, date: yesterday, sequence: 2, started_at: `${yesterday} 16:20:09`, last_at: `${yesterday} 23:41:09`, bytes: 68120, label: `${yesterday} #2` },
    { id: `${yesterday.replace(/-/g, '')}-1`, active: false, date: yesterday, sequence: 1, started_at: `${yesterday} 09:02:18`, last_at: `${yesterday} 16:12:55`, bytes: 51200, label: `${yesterday} #1` },
    { id: `${twoDays.replace(/-/g, '')}-1`, active: false, date: twoDays, sequence: 1, started_at: `${twoDays} 12:30:00`, last_at: `${twoDays} 22:18:45`, bytes: 33792, label: `${twoDays} #1` }
  ]
})()

const demoLogSources: LogSourceInfo[] = [
  { source: 'system', description: '系统运行日志', plugin_name: 'system', kind: 'system' },
  { source: 'Plugin Loader', description: '插件加载器日志', plugin_name: 'Plugin Loader', kind: 'system' },
  { source: 'OneBot v11', description: 'OneBot v11 适配器日志', plugin_name: 'OneBot v11', kind: 'adapter' },
  { source: 'Schedule Plugin', description: 'Schedule 插件日志', plugin_name: 'Schedule Plugin', kind: 'plugin' },
  { source: 'AI Chat Plugin', description: 'AI Chat 插件日志', plugin_name: 'AI Chat Plugin', kind: 'plugin' },
  { source: 'login', description: '登录成功、密钥错误和封禁记录', plugin_name: 'API 登录', kind: 'login' }
]

const demoMarketplace: PluginMarketResponse = {
  schemaVersion: 1,
  generatedAt: '2026-07-14T08:00:00Z',
  plugins: [
    {
      id: 'weather',
      kind: 'plugin',
      name: 'Weather',
      description: '演示：天气查询、空气质量、灾害预警与城市订阅。',
      category: '工具',
      authors: [{ name: 'Mika', url: 'https://github.com/mika' }],
      repository: 'https://github.com/ShirokaProject/ShiroBot.Plugin.Weather',
      license: 'MIT',
      compatibility: { shirobot: '>=0.1.0', framework: 'net10.0', status: 'verified', abi: { 'ShiroBot.SDK': '1.1.0.0' } },
      deprecated: false,
      release: {
        version: '2.3.0',
        prerelease: false,
        publishedAt: '2026-05-28T10:00:00Z',
        pageUrl: 'https://github.com/ShirokaProject/ShiroBot.Plugin.Weather/releases/tag/v2.3.0',
        downloadCount: 18000,
        asset: {
          name: 'ShiroBot.Plugin.Weather.zip',
          url: 'https://github.com/ShirokaProject/ShiroBot.Plugin.Weather/releases/download/v2.3.0/ShiroBot.Plugin.Weather.zip',
          size: 245760,
          digest: `sha256:${'1'.repeat(64)}`
        }
      },
      health: { status: 'available', message: 'Release 与插件清单校验通过。' }
    },
    {
      id: 'rss',
      kind: 'plugin',
      name: 'RSS Hub',
      description: '演示：订阅 RSS 源并自动推送到群聊或私聊。',
      category: '订阅',
      authors: [{ name: 'Community', url: 'https://github.com/ShirokaProject' }],
      repository: 'ShirokaProject/ShiroBot.Plugin.Rss',
      license: 'GPL-3.0',
      compatibility: { shirobot: '>=0.1.0', framework: 'net10.0', status: 'verified', abi: { 'ShiroBot.SDK': '1.1.0.0', 'ShiroBot.Model.QQ': '1.0.0.0' } },
      deprecated: false,
      release: {
        version: '1.4.2',
        prerelease: false,
        publishedAt: '2026-04-18T08:30:00Z',
        pageUrl: 'https://github.com/ShirokaProject/ShiroBot.Plugin.Rss/releases/tag/v1.4.2',
        downloadCount: 9600,
        asset: {
          name: 'ShiroBot.Plugin.Rss.dll',
          url: 'https://github.com/ShirokaProject/ShiroBot.Plugin.Rss/releases/download/v1.4.2/ShiroBot.Plugin.Rss.dll',
          size: 132096,
          digest: `sha256:${'2'.repeat(64)}`
        }
      },
      health: { status: 'available', message: 'Release 与插件清单校验通过。' }
    },
    {
      id: 'ai-chat',
      kind: 'plugin',
      name: 'AI Chat',
      description: '演示：接入大模型，实现群聊问答、总结和角色对话。',
      category: 'AI',
      authors: [{ name: 'Shiro Labs', url: 'https://github.com/ShirokaProject' }],
      repository: 'ShirokaProject/ShiroBot.Plugin.AIChat',
      license: 'Apache-2.0',
      compatibility: { shirobot: '>=0.1.0', framework: 'net10.0', status: 'verified', abi: { 'ShiroBot.SDK': '1.1.0.0' } },
      deprecated: false,
      release: {
        version: '0.7.0',
        prerelease: false,
        publishedAt: '2026-06-10T14:20:00Z',
        pageUrl: 'https://github.com/ShirokaProject/ShiroBot.Plugin.AIChat/releases/tag/v0.7.0',
        downloadCount: 31000,
        asset: {
          name: 'ShiroBot.Plugin.AIChat.zip',
          url: 'https://github.com/ShirokaProject/ShiroBot.Plugin.AIChat/releases/download/v0.7.0/ShiroBot.Plugin.AIChat.zip',
          size: 524288,
          digest: `sha256:${'3'.repeat(64)}`
        }
      },
      health: { status: 'available', message: 'Release、资源和兼容性声明均有效。' },
      installed: { version: '0.6.0', enabled: false }
    }
  ]
}

for (const plugin of demoPlugins.filter(plugin => plugin.hasUpdate && !demoMarketplace.plugins.some(entry => entry.id === plugin.id))) {
  const repository = `https://github.com/ShirokaProject/ShiroBot.Plugin.${plugin.name.replace(/\s+/g, '')}`
  const version = plugin.latestVersion ?? plugin.version
  demoMarketplace.plugins.push({
    id: plugin.id, kind: 'plugin', name: plugin.name, description: plugin.description ?? '',
    category: plugin.category ?? '工具', authors: [{ name: plugin.author ?? 'Shiro Labs' }], repository,
    license: 'MIT', compatibility: { shirobot: '>=0.9.3', framework: 'net10.0' }, deprecated: false,
    release: {
      version, prerelease: false, publishedAt: '2026-10-09T00:00:00Z', pageUrl: `${repository}/releases/tag/v${version}`,
      downloadCount: 1200,
      asset: { name: `${plugin.id}.dll`, url: `${repository}/releases/download/v${version}/${plugin.id}.dll`, size: 131072, digest: `sha256:${'9'.repeat(64)}` }
    },
    health: { status: 'available', message: '演示更新包。' },
    installed: { version: plugin.version, enabled: plugin.status === 'enabled' }
  })
}

// Representative Model, dependency and debug entries for the local demo.
for (const { owner, ...entry } of [
  { id: 'telegram-tools', name: 'Telegram Tools', category: 'utility', owner: 'ShirokaProject',
    description: '演示：Telegram 群组管理、消息链接与频道工具。', models: ['Telegram'] },
  { id: 'discord-tools', name: 'Discord Tools', category: 'management', owner: 'ShirokaProject',
    description: '演示：Discord 服务器管理与角色工具。', models: ['Discord'] },
  { id: 'community-bridge', name: 'Community Bridge', category: 'integration', owner: 'Community',
    description: '演示：连接 QQ 与 Telegram 的跨平台消息工具。', models: ['QQ', 'Telegram'] },
  { id: 'playground', name: 'Playground', category: 'utility', owner: 'ShirokaProject',
    description: '演示：为 AIChat 等插件提供 playground.exec、playground.run 等沙盒接口。', dependencyOnly: true },
  { id: 'event-inspector', name: 'Event Inspector', category: 'debug', owner: 'ShirokaProject',
    description: '演示：查看通用消息事件与调用结果，辅助插件开发和诊断。', models: [] },
  { id: 'qq-debug', name: 'QQ Debug', category: 'development', owner: 'Community',
    description: '演示：检查 QQ 消息事件和平台接口。', models: ['QQ'] }
]) {
  const repository = `https://github.com/${owner}/ShiroBot.Plugin.${entry.id}`
  const models = 'models' in entry ? entry.models : []
  demoMarketplace.plugins.push({
    ...entry, kind: 'plugin', authors: [{ name: owner }], repository, license: 'MIT', deprecated: false,
    compatibility: { shirobot: 'unknown', framework: 'net10.0', status: 'verified', abi: {
      'ShiroBot.SDK': '1.1.0.0', ...Object.fromEntries(models.map(model => [`ShiroBot.Model.${model}`, '1.0.0.0']))
    } },
    release: { version: '1.0.0', prerelease: false, publishedAt: '2026-12-01T00:00:00Z',
      pageUrl: `${repository}/releases/tag/v1.0.0`, downloadCount: 120,
      asset: { name: `${entry.id}.dll`, url: `${repository}/releases/download/v1.0.0/${entry.id}.dll`, size: 65536, digest: `sha256:${'6'.repeat(64)}` } },
    health: { status: 'available', message: '演示目录条目。' }
  })
}

const demoPendingGithubInstalls = new Map<string, PluginUploadParsedResponse>()

const demoMigrationFiles = ['adapters/OneBot', 'plugins/Echo', 'plugins/Admin', 'plugins/Schedule'].flatMap((folder, i) =>
  ['config.toml', 'main.dll', 'data/db', 'data/items.json', 'assets/icon.png', 'README.md'].map((name, n) => ({
    path: folder + '/' + name, bytes: i ? 267165 + Number(n < 2) : 246666 + Number(n < 4)
  })))

const demoDataMigrationSummary: {
  config: { exists: boolean; bytes: number }
  adapters: { files: number; bytes: number; items: string[] }
  plugins: { files: number; bytes: number; items: string[] }
  total_files: number
  total_bytes: number
  pending_import: null | {
    mode: 'replace' | 'merge'
    preserve_api_config: boolean
    staged_at: string
    source_file: string | null
    has_config: boolean
    has_adapters: boolean
    has_plugins: boolean
    config_files: number
    adapter_files: number
    plugin_files: number
    total_files: number
    total_bytes: number
    adapters: string[]
    plugins: string[]
  }
} = {
  config: { exists: true, bytes: 2480 },
  adapters: { files: 6, bytes: 1480000, items: ['ShiroBot.Adapter.OneBot'] },
  plugins: { files: 18, bytes: 4808976, items: ['Echo', 'Admin', 'Schedule', 'AI Chat'] },
  total_files: 25,
  total_bytes: 6291456,
  pending_import: null
}

function clone<T>(value: T): T {
  return structuredClone(value)
}

function mergeConfig(target: AppConfigData, patch: AppConfigData) {
  for (const [key, value] of Object.entries(patch)) {
    const current = target[key]
    if (value && typeof value === 'object' && !Array.isArray(value) && current && typeof current === 'object' && !Array.isArray(current)) {
      mergeConfig(current as AppConfigData, value as AppConfigData)
    } else {
      target[key] = clone(value)
    }
  }
}

function methodOf(init?: RequestInit) {
  return (init?.method ?? 'GET').toUpperCase()
}

const demoRawConfigs = new Map<string, string>()

function demoListeners(pluginId: string): PluginListeners {
  const route = (match: string, extra: { pattern?: string; argument?: string; description?: string } = {}) =>
    ({ match, pattern: extra.pattern ?? null, argument: extra.argument ?? null, description: extra.description ?? null })
  const event = (type: string, extra: { platform_kind?: string; filtered?: boolean; description?: string } = {}) =>
    ({ type, full_type: `ShiroBot.SDK.Models.${type}`, platform_kind: extra.platform_kind ?? null, filtered: extra.filtered ?? false, description: extra.description ?? null })
  const menu = route('exact', { pattern: '菜单' })
  switch (pluginId) {
    case 'echo':
      return { group: [route('prefix', { pattern: '/echo' }), menu], direct: [menu], group_all_messages: false, direct_all_messages: false, events: [] }
    case 'ai-chat':
      return {
        group: [route('mention'), route('reply'), route('custom', { description: '包含关键词 天气' })],
        direct: [route('all')],
        group_all_messages: false,
        direct_all_messages: false,
        events: [event('PlatformEvent', { platform_kind: 'poke' })]
      }
    default:
      return {
        group: [route('prefix', { pattern: '/' + pluginId })],
        direct: [],
        group_all_messages: false,
        direct_all_messages: false,
        events: [event('MemberJoinedEvent'), event('MemberLeftEvent', { filtered: true })]
      }
  }
}

function createDemoPluginActions(plugin: BackendPlugin): PluginActionDefinition[] {
  const actions: PluginActionDefinition[] = [
    {
      id: 'reload',
      label: '重新加载',
      description: '卸载并重新加载当前插件。',
      tone: 'neutral',
      requires_confirmation: false,
      confirmation_text: ''
    }
  ]

  if (plugin.hasUpdate) {
    actions.unshift({
      id: 'update',
      label: '更新插件',
      description: `更新到 v${plugin.latestVersion ?? plugin.version}。`,
      tone: 'primary',
      requires_confirmation: true,
      confirmation_text: `确定将 ${plugin.name} 更新到 v${plugin.latestVersion ?? plugin.version} 吗？`
    })
  }

  actions.push({
    id: 'report',
    label: '生成报告',
    description: '演示：结果在居中对话框中显示。',
    tone: 'neutral',
    requires_confirmation: false,
    confirmation_text: ''
  })

  actions.push({
    id: 'uninstall',
    label: '卸载插件',
    description: '移除插件文件和当前加载实例。',
    tone: 'danger',
    requires_confirmation: true,
    confirmation_text: `确定卸载 ${plugin.name} 吗？此操作无法撤销。`
  })
  return actions
}

// ---------- demo log stream (stands in for the /api/v1/logs/stream WebSocket) ----------

const demoStreamLines: Array<Omit<LogEntry, 'time'>> = [
  { source: 'system', level: 'info', message: 'Shirobot 主程序启动，运行方式 docker。' },
  { source: 'Plugin Loader', level: 'success', message: 'Echo v1.0.0 已加载，耗时 42ms。' },
  { source: 'Plugin Loader', level: 'success', message: 'Admin v0.4.2 已加载，耗时 18ms。' },
  { source: 'OneBot v11', level: 'info', message: 'WebSocket 已连接 ws://127.0.0.1:3001' },
  { source: 'OneBot v11', level: 'log', message: '收到群消息 示例群聊(100000001) 小明(200000001)发送: 你好，Shirobot' },
  { source: 'OneBot v11', level: 'log', message: '发送群消息 示例群聊(100000001): 你好呀～' },
  { source: 'Schedule Plugin', level: 'warning', message: '心跳任务延迟 132ms。' },
  { source: 'AI Chat Plugin', level: 'error', message: '缺少 API Key，请在插件配置中填写服务商凭据。' },
  { source: 'OneBot v11', level: 'log', message: '收到私聊消息 小红(200000002)发送: /help' },
  { source: 'Plugin Loader', level: 'info', message: '检查插件更新：2 个可更新。' },
  { source: 'system', level: 'info', message: 'GC 完成，堆内存 32 MB。' },
  { source: 'login', level: 'info', message: '登录成功：203.0.113.8，Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36（新设备）' },
  { source: 'login', level: 'warning', message: '密钥错误：198.51.100.23，curl' },
  { source: 'login', level: 'error', message: '198.51.100.23 在 10 分钟内 5 次密钥错误，封禁 30 分钟' }
]

function demoLogTime(offsetSeconds = 0) {
  return new Date(Date.now() - offsetSeconds * 1000).toTimeString().slice(0, 8)
}

/**
 * Replays a realistic multi-hour history modeled on real shirobot JSONL archives
 * without continuously auto-appending lines that yank the reader's scroll position.
 */
export function openDemoLogStream(onMessage: (message: LogStreamMessage) => void) {
  const now = new Date()
  const dayStart = new Date(now)
  dayStart.setHours(0, 0, 0, 0)
  const spanSeconds = Math.max(3600, Math.floor((now.getTime() - dayStart.getTime()) / 1000))
  const total = 96
  const history = Array.from({ length: total }, (_, index) => {
    const ratio = total > 1 ? index / (total - 1) : 1
    const offsetSeconds = Math.round(spanSeconds * (1 - ratio))
    const sample = index === 0 ? demoStreamLines[0] : demoStreamLines[(index - 1) % (demoStreamLines.length - 1) + 1]
    return {
      ...sample,
      time: demoLogTime(offsetSeconds)
    }
  })
  const start = window.setTimeout(() => {
    onMessage({ type: 'connected', source: 'ALL', tail: history.length })
    onMessage({ type: 'history', data: history })
  }, 150)
  return () => {
    window.clearTimeout(start)
  }
}

export async function getDemoApiResponse<T>(path: string, init?: RequestInit): Promise<T> {
  const url = new URL(path, 'https://demo.shirobot.local')
  const method = methodOf(init)
  const pathname = url.pathname

  if (method === 'GET' && pathname === '/api/v1/restart-notice') return { recommended: false, reasons: [] } as T

  if (method === 'GET' && pathname === '/api/v1/overview') return clone(demoOverview) as T
  if (method === 'GET' && pathname === '/api/v1/plugins/contract-abi') return {
    'ShiroBot.SDK': '1.1.0.0', 'ShiroBot.Model.QQ': '1.0.0.0',
    'ShiroBot.Model.Telegram': '1.0.0.0', 'ShiroBot.Model.Discord': '1.0.0.0'
  } as T
  if (method === 'GET' && pathname === '/api/v1/plugins/list') return clone(demoPlugins) as T
  if (method === 'GET' && pathname === '/api/v1/adapter-packages') return clone(demoAdapterPackages) as T
  if (method === 'GET' && pathname === '/api/v1/adapters') return clone(demoAdapters) as T
  if (method === 'GET' && pathname === '/api/v1/adapter-market/adapters') {
    // Demo: a third-party catalog lists one community adapter so switching is visible.
    if (url.searchParams.get('source')) {
      return [{ id: 'community.adapter.kook', name: 'KOOK 适配器', version: '0.3.1', platform: 'kook', description: '演示：社区维护的 KOOK 平台连接适配器。', repository: 'community/ShiroBot.Adapter.Kook', authors: ['Community'], downloadCount: 320, installedVersion: null, health: 'available', asset: { url: 'https://github.com/community/ShiroBot.Adapter.Kook/releases/download/v0.3.1/Kook.zip', name: 'Kook.zip', digest: `sha256:${'7'.repeat(64)}`, size: 142000 } }] as T
    }
    return clone({
      generatedAt: '2026-07-14T08:00:00Z',
      adapters: demoAdapterMarket.map(entry => ({
        ...entry,
        installedVersion: demoAdapterPackages.find(adapter => adapter.id === entry.id)?.version ?? null
      }))
    }) as T
  }

  if (method === 'GET' && pathname === '/api/v1/adapter-market/resolve') {
    const repository = url.searchParams.get('repository') ?? ''
    const [owner = 'unknown', repo = 'adapter'] = new URL(repository).pathname.split('/').filter(Boolean)
    // Demo: repos whose name mentions "draft" have no qualifying release.
    const qualifies = !/draft/i.test(repo)
    return {
      id: `${owner}.${repo}`.toLowerCase(),
      name: repo.replace(/^ShiroBot\.Adapter\./i, ''),
      version: qualifies ? '0.2.0' : '—',
      platform: repo.replace(/^ShiroBot\.Adapter\./i, '').toLowerCase(),
      description: qualifies ? '演示：直接从仓库识别的适配器，未收录在任何目录中。' : '演示：该仓库暂未提供符合规则的发布。',
      repository,
      authors: [owner],
      downloadCount: qualifies ? 8 : null,
      installedVersion: null,
      health: qualifies ? 'available' : 'no-release',
      health_message: qualifies ? '最新 Release 符合 Shirobot 发布规则。' : '未找到符合 Shirobot 规则的 Release（需要附带适配器包与 sha256 校验）。',
      asset: qualifies ? { url: `${repository}/releases/download/v0.2.0/${repo}.zip`, name: `${repo}.zip`, digest: `sha256:${'8'.repeat(64)}`, size: 96000 } : undefined
    } as T
  }

  const adapterConfigMatch = pathname.match(/^\/api\/v1\/adapters\/([^/]+)\/config$/)
  if (adapterConfigMatch && method === 'GET') return clone({ adapter_id: decodeURIComponent(adapterConfigMatch[1]), ...demoAdapterConfig, raw_config: true }) as T
  if (adapterConfigMatch && method === 'PATCH') {
    const payload = JSON.parse(String(init?.body ?? '{}')) as { config?: typeof demoAdapterConfig.config }
    if (payload.config) demoAdapterConfig.config = { ...demoAdapterConfig.config, ...payload.config }
    return clone({ adapter_id: decodeURIComponent(adapterConfigMatch[1]), ...demoAdapterConfig }) as T
  }
  if (method === 'GET' && pathname === '/api/v1/adapter') return clone(demoAdapter) as T
  if (method === 'POST' && pathname === '/api/v1/adapter/reload') {
    const payload = JSON.parse(String(init?.body ?? '{}')) as { assembly_path?: string }
    demoAdapter = {
      ...demoAdapter,
      loaded: true,
      assemblyPath: payload.assembly_path || demoAdapter.assemblyPath
    }
    return { ok: true, adapter: clone(demoAdapter) } as T
  }
  if (method === 'POST' && pathname === '/api/v1/adapter/stop') {
    demoAdapter = { ...demoAdapter, loaded: false, platform: '未声明' }
    return { ok: true, adapter: clone(demoAdapter) } as T
  }
  if (method === 'GET' && pathname === '/api/v1/models/list') return clone(demoModels) as T

  const instanceCreateMatch = pathname.match(/^\/api\/v1\/adapters\/([^/]+)\/instances$/)
  if (method === 'POST' && instanceCreateMatch) {
    const packageId = decodeURIComponent(instanceCreateMatch[1] ?? '')
    const pkg = demoAdapterPackages.find(item => item.id === packageId)
    const payload = JSON.parse(String(init?.body ?? '{}')) as { id?: string; name?: string }
    const id = payload.id?.trim() ?? ''
    if (!pkg || !/^[a-z0-9._-]{1,64}$/i.test(id) || demoAdapters.some(item => item.id.toLowerCase() === id.toLowerCase())) throw new Error('实例 ID 无效或已存在。')
    const adapter = { ...pkg, id, packageId, name: payload.name || id, loaded: false, enabled: false }
    demoAdapters.push(adapter)
    return { ok: true, adapter: clone(adapter), message: '实例已创建，请配置后启动。' } as T
  }
  const packageActionMatch = pathname.match(/^\/api\/v1\/adapter-packages\/([^/]+)\/(start|stop|reload)$/)
  if (method === 'POST' && packageActionMatch) {
    const id = decodeURIComponent(packageActionMatch[1] ?? '')
    const pkg = demoAdapterPackages.find(item => item.id === id)
    if (!pkg) throw new Error('Demo adapter package not found')
    const action = packageActionMatch[2]
    if (action !== 'reload') pkg.enabled = action === 'start'
    for (const adapter of demoAdapters.filter(item => (item.packageId || item.id) === id)) {
      if (action === 'stop') adapter.loaded = false
      else if (action === 'start' && adapter.enabled !== false) adapter.loaded = true
    }
    return { ok: true, message: action === 'reload' ? '已重载运行中的实例。' : `适配器已${action === 'start' ? '打开' : '关闭'}。` } as T
  }
  const deletePackageMatch = pathname.match(/^\/api\/v1\/adapter-packages\/([^/]+)$/)
  if (method === 'DELETE' && deletePackageMatch) {
    const id = decodeURIComponent(deletePackageMatch[1] ?? '')
    const index = demoAdapterPackages.findIndex(item => item.id === id)
    if (index >= 0) demoAdapterPackages.splice(index, 1)
    for (let i = demoAdapters.length - 1; i >= 0; i--) if ((demoAdapters[i]?.packageId || demoAdapters[i]?.id) === id) demoAdapters.splice(i, 1)
    return { ok: true, message: '适配器包及实例已删除。' } as T
  }

  const adapterActionMatch = pathname.match(/^\/api\/v1\/adapters\/([^/]+)\/(start|stop|reload)$/)
  if (method === 'POST' && adapterActionMatch) {
    const id = decodeURIComponent(adapterActionMatch[1] ?? '')
    const adapter = demoAdapters.find(item => item.id === id)
    if (!adapter) throw new Error('Demo adapter not found')
    const action = adapterActionMatch[2]
    adapter.loaded = action !== 'stop'
    if (action !== 'reload') adapter.enabled = action === 'start'
    if (adapter.id === demoAdapter.id) demoAdapter = adapter
    return { ok: true, message: `${adapter.name} 已${action === 'start' ? '启动' : action === 'stop' ? '停止' : '重载'}。`, adapter: clone(adapter), restart_required: false } as T
  }

  const deleteAdapterMatch = pathname.match(/^\/api\/v1\/adapters\/([^/]+)$/)
  if (method === 'PATCH' && deleteAdapterMatch) {
    const adapter = demoAdapters.find(item => item.id === decodeURIComponent(deleteAdapterMatch[1] ?? ''))
    if (!adapter) throw new Error('Demo adapter not found')
    const payload = JSON.parse(String(init?.body ?? '{}')) as { id?: string; name?: string }
    if (payload.id) adapter.id = payload.id
    adapter.name = payload.name || adapter.id
    return { ok: true, adapter: clone(adapter), message: '实例已保存。' } as T
  }
  if (method === 'DELETE' && deleteAdapterMatch) {
    const id = decodeURIComponent(deleteAdapterMatch[1] ?? '')
    const index = demoAdapters.findIndex(item => item.id === id)
    if (index < 0) throw new Error('Demo adapter not found')
    const [adapter] = demoAdapters.splice(index, 1)
    return { ok: true, message: `${adapter?.name ?? '适配器'} 已删除。`, restart_required: false } as T
  }

  if (method === 'POST' && pathname === '/api/v1/adapters/upload') {
    const preview: AdapterStatus = { id: 'shirobot.adapter.local-preview', name: '本地适配器', version: '1.0.0', platform: 'custom', loaded: false, assemblyPath: null, description: '本地上传包预览。', error: null, restartRequired: false, rollback: null }
    demoPendingAdapterInstalls.set('demo-adapter-upload', preview)
    return { upload_id: 'demo-adapter-upload', adapter: preview, package: { file_name: 'ShiroBot.Adapter.Local.zip', type: 'zip', size: 123456 }, conflict: { exists: false } } as T
  }

  if (method === 'POST' && pathname === '/api/v1/adapters/install/github') {
    const payload = JSON.parse(String(init?.body ?? '{}')) as { repository?: string }
    const entry = demoAdapterMarket.find(item => item.repository === payload.repository)
    if (!entry) throw new Error('演示目录中未找到该 GitHub 仓库。')
    const preview: AdapterStatus = { id: entry.id, name: entry.name, version: entry.version, platform: entry.platform, loaded: false, assemblyPath: null, description: entry.description, error: null, restartRequired: false, rollback: null }
    const uploadId = `demo-adapter-${entry.id}`
    demoPendingAdapterInstalls.set(uploadId, preview)
    return { upload_id: uploadId, adapter: preview, package: { file_name: entry.asset?.name, type: 'zip', size: entry.asset?.size }, source: { type: 'github' }, conflict: { exists: Boolean(entry.installedVersion), installed_version: entry.installedVersion } } as T
  }

  const confirmAdapterUploadMatch = pathname.match(/^\/api\/v1\/adapters\/upload\/([^/]+)\/confirm$/)
  if (method === 'POST' && confirmAdapterUploadMatch) {
    const uploadId = decodeURIComponent(confirmAdapterUploadMatch[1] ?? '')
    const adapter = demoPendingAdapterInstalls.get(uploadId)
    if (!adapter) throw new Error('演示安装预览已过期。')
    const existing = demoAdapterPackages.findIndex(item => item.id === adapter.id)
    if (existing >= 0) {
      demoAdapterPackages.splice(existing, 1, adapter)
      for (const instance of demoAdapters) if ((instance.packageId || instance.id) === adapter.id) instance.version = adapter.version
    } else demoAdapterPackages.push(adapter)
    demoPendingAdapterInstalls.delete(uploadId)
    return { ok: true, message: `${adapter.name} 程序集已安装，可展开添加实例。`, adapter, restart_required: false } as T
  }

  const cancelAdapterUploadMatch = pathname.match(/^\/api\/v1\/adapters\/upload\/([^/]+)$/)
  if (method === 'DELETE' && cancelAdapterUploadMatch) {
    demoPendingAdapterInstalls.delete(decodeURIComponent(cancelAdapterUploadMatch[1] ?? ''))
    return { ok: true } as T
  }

  const pluginActionMatch = pathname.match(/^\/api\/v1\/plugins\/([^/]+)\/(enable|disable)$/)
  if (method === 'POST' && pluginActionMatch) {
    const plugin = demoPlugins.find(item => item.id === decodeURIComponent(pluginActionMatch[1] ?? ''))
    if (!plugin) throw new Error('Demo plugin not found')
    const action = pluginActionMatch[2]

    if (action === 'enable') plugin.status = 'enabled'
    if (action === 'disable') plugin.status = 'disabled'
    plugin.enable = action === 'enable'
    const marketPlugin = demoMarketplace.plugins.find(item => item.id === plugin.id)
    if (marketPlugin?.installed) marketPlugin.installed.enabled = action === 'enable'

    return { ok: true, message: `Plugin ${plugin.id} ${action}d.` } as T
  }

  const pluginHostActionMatch = pathname.match(/^\/api\/v1\/plugins\/([^/]+)\/(update|delete)$/)
  if (method === 'POST' && pluginHostActionMatch) {
    const plugin = demoPlugins.find(item => item.id === decodeURIComponent(pluginHostActionMatch[1] ?? ''))
    if (!plugin) throw new Error('Demo plugin not found')
    const action = pluginHostActionMatch[2]
    if (action === 'update') {
      plugin.version = plugin.latestVersion ?? plugin.version
      plugin.hasUpdate = false
      return { ok: true, message: `${plugin.name} 已更新。` } as T
    }

    demoPlugins.splice(demoPlugins.indexOf(plugin), 1)
    const marketPlugin = demoMarketplace.plugins.find(item => item.id === plugin.id)
    if (marketPlugin) delete marketPlugin.installed
    return { ok: true, message: `${plugin.name} 已卸载。` } as T
  }

  const rawConfigMatch = pathname.match(/^\/api\/v1\/(plugins|adapters)\/([^/]+)\/config\/raw$/)
  if (rawConfigMatch) {
    const key = `${rawConfigMatch[1]}:${decodeURIComponent(rawConfigMatch[2] ?? '')}`
    if (method === 'PUT') {
      const payload = JSON.parse(String(init?.body ?? '{}')) as { content?: string }
      demoRawConfigs.set(key, payload.content ?? '')
    }
    const content = demoRawConfigs.get(key) ?? '# 演示模式：这里显示组件的 config.toml\nenabled = true\n\n[advanced]\nretry = 3\n'
    return { content, revision: String(content.length), apply_status: method === 'PUT' ? 'applied' : null } as T
  }

  const pluginDetailMatch = pathname.match(/^\/api\/v1\/plugins\/([^/]+)$/)
  if (method === 'GET' && pluginDetailMatch && pluginDetailMatch[1] !== 'list') {
    const plugin = demoPlugins.find(item => item.id === decodeURIComponent(pluginDetailMatch[1] ?? ''))
    if (!plugin) throw new Error('Demo plugin not found')
    return { id: plugin.id, name: plugin.name, version: plugin.version, listeners: plugin.status === 'enabled' ? demoListeners(plugin.id) : null } as T
  }

  const pluginActionsMatch = pathname.match(/^\/api\/v1\/plugins\/([^/]+)\/actions$/)
  if (method === 'GET' && pluginActionsMatch) {
    const plugin = demoPlugins.find(item => item.id === decodeURIComponent(pluginActionsMatch[1] ?? ''))
    if (!plugin) throw new Error('Demo plugin not found')
    return { actions: createDemoPluginActions(plugin) } as T
  }

  const runPluginActionMatch = pathname.match(/^\/api\/v1\/plugins\/([^/]+)\/actions\/([^/]+)$/)
  if (method === 'POST' && runPluginActionMatch) {
    const plugin = demoPlugins.find(item => item.id === decodeURIComponent(runPluginActionMatch[1] ?? ''))
    if (!plugin) throw new Error('Demo plugin not found')
    const actionId = decodeURIComponent(runPluginActionMatch[2] ?? '')

    if (actionId === 'update' && plugin.latestVersion) {
      plugin.version = plugin.latestVersion
      plugin.hasUpdate = false
      const marketPlugin = demoMarketplace.plugins.find(item => item.id === plugin.id)
      if (marketPlugin?.installed) marketPlugin.installed.version = plugin.version
    }
    if (actionId === 'uninstall') {
      demoPlugins.splice(demoPlugins.indexOf(plugin), 1)
      const marketPlugin = demoMarketplace.plugins.find(item => item.id === plugin.id)
      if (marketPlugin) delete marketPlugin.installed
    }

    if (actionId === 'report') {
      return {
        ok: true,
        message: '报告已生成。',
        refresh: false,
        title: `${plugin.name} 运行报告`,
        details: `处理消息：1,284 条\n命令命中：312 次\n平均耗时：48 ms\n\n最近错误：无`
      } as T
    }

    return { ok: true, message: `${plugin.name}：${actionId} 已完成。`, refresh: true } as T
  }

  if (method === 'POST' && pathname === '/api/v1/plugins/upload') {
    return clone({
      upload_id: 'demo-upload-id',
      status: 'parsed',
      plugin: {
        id: 'GithubView',
        name: 'Github 预览插件',
        version: '1.0.0',
        enable: true,
        author: 'greepar',
        repo: 'greepar/ShiroBot.Plugin.GithubView',
        description: '解析 GitHub 仓库链接并渲染相关信息卡片。',
        category: 'Development'
      },
      package: {
        file_name: 'ShiroBot.Plugin.GithubView.dll',
        type: 'dll',
        size: 123456
      },
      conflict: {
        exists: true,
        installed_version: '1.0.0',
        uploaded_version: '1.0.0',
        action: 'replace'
      }
    } satisfies PluginUploadResponse) as T
  }

  if (method === 'POST' && pathname === '/api/v1/plugins/install/github') {
    const payload = JSON.parse(String(init?.body ?? '{}')) as { repository?: string }
    const marketPlugin = demoMarketplace.plugins.find(plugin => plugin.repository === payload.repository)
    if (!marketPlugin) throw new Error('演示目录中未找到该 GitHub 仓库。')
    if (!marketPlugin.release.version || !marketPlugin.release.pageUrl || !marketPlugin.release.asset) {
      throw new Error('演示目录项没有可安装资源。')
    }

    const installed = demoPlugins.find(plugin => plugin.id === marketPlugin.id)
    const uploadId = `demo-github-${marketPlugin.id}`
    const preview: PluginUploadParsedResponse = {
      upload_id: uploadId,
      status: 'parsed',
      source: {
        type: 'github',
        repository: marketPlugin.repository,
        release_name: `v${marketPlugin.release.version}`,
        release_version: marketPlugin.release.version,
        release_url: marketPlugin.release.pageUrl,
        asset_name: marketPlugin.release.asset.name,
        asset_type: marketPlugin.release.asset.name.endsWith('.zip') ? 'zip' : 'dll'
      },
      plugin: {
        id: marketPlugin.id,
        name: marketPlugin.name,
        version: marketPlugin.release.version,
        author: marketPlugin.authors.map(author => author.name).join(', '),
        repo: marketPlugin.repository,
        description: marketPlugin.description,
        category: marketPlugin.category
      },
      package: {
        file_name: marketPlugin.release.asset.name,
        type: marketPlugin.release.asset.name.endsWith('.zip') ? 'zip' : 'dll',
        size: marketPlugin.release.asset.size
      },
      conflict: {
        exists: Boolean(installed),
        installed_version: installed?.version,
        installed_enabled: installed ? installed.enable : null,
        uploaded_version: marketPlugin.release.version,
        action: installed ? 'replace' : 'install'
      }
    }
    demoPendingGithubInstalls.set(uploadId, preview)
    return clone(preview) as T
  }

  const confirmUploadMatch = pathname.match(/^\/api\/v1\/plugins\/upload\/([^/]+)\/confirm$/)
  if (method === 'POST' && confirmUploadMatch) {
    const uploadId = decodeURIComponent(confirmUploadMatch[1] ?? '')
    const pendingInstall = demoPendingGithubInstalls.get(uploadId)
    if (pendingInstall) {
      const payload = JSON.parse(String(init?.body ?? '{}')) as { enable?: boolean }
      const existing = demoPlugins.find(plugin => plugin.id === pendingInstall.plugin.id)
      const installedPlugin: BackendPlugin = {
        ...pendingInstall.plugin,
        enable: payload.enable ?? true,
        status: payload.enable === false ? 'disabled' : 'enabled',
        latestVersion: pendingInstall.plugin.version,
        hasUpdate: false,
        permissions: [],
        history: [{ version: pendingInstall.plugin.version, date: '2026-07-14' }]
      }
      if (existing) Object.assign(existing, installedPlugin)
      else demoPlugins.push(installedPlugin)

      const marketPlugin = demoMarketplace.plugins.find(plugin => plugin.id === pendingInstall.plugin.id)
      if (marketPlugin) {
        marketPlugin.installed = { version: pendingInstall.plugin.version, enabled: installedPlugin.status === 'enabled' }
      }
      demoPendingGithubInstalls.delete(uploadId)
      return { success: true, plugin: { id: pendingInstall.plugin.id, enable: installedPlugin.status === 'enabled' } } as T
    }
    return { success: true, plugin: { id: 'GithubView', enable: true } } as T
  }

  const cancelUploadMatch = pathname.match(/^\/api\/v1\/plugins\/upload\/([^/]+)$/)
  if (method === 'DELETE' && cancelUploadMatch) {
    demoPendingGithubInstalls.delete(decodeURIComponent(cancelUploadMatch[1] ?? ''))
    return { success: true } as T
  }

  if (method === 'GET' && pathname === '/api/v1/directory/users') return {
    entries: [
      { instance: 'milky-main', instance_name: 'QQ 主号', id: '1034028486', name: '小白' },
      { instance: 'milky-main', instance_name: 'QQ 主号', id: '730188102', name: 'Shiroka' },
      { instance: 'tg', instance_name: 'Telegram', id: '5521039', name: 'shiro_dev' }
    ],
    unavailable: [{ instance: 'qq-official', instance_name: 'QQ 官方', reason: '不支持读取好友列表' }]
  } as T
  if (method === 'GET' && pathname === '/api/v1/directory/groups') return {
    entries: [
      { instance: 'milky-main', instance_name: 'QQ 主号', id: '1034028486', name: 'ShiroBot 交流群' },
      { instance: 'milky-main', instance_name: 'QQ 主号', id: '913449089', name: '测试群' },
      { instance: 'milky-alt', instance_name: 'QQ 小号', id: '913449089', name: '测试群' }
    ],
    unavailable: []
  } as T
  if (method === 'GET' && /^\/api\/v1\/plugins\/[^/]+\/pages$/.test(pathname)) return { pages: [] } as T

  if (method === 'GET' && /^\/api\/v1\/plugins\/[^/]+\/config$/.test(pathname)) return { ...clone(demoPluginConfig), raw_config: true } as T
  if (method === 'PATCH' && /^\/api\/v1\/plugins\/[^/]+\/config$/.test(pathname)) {
    const payload = JSON.parse(String(init?.body ?? '{}')) as { config?: typeof demoPluginConfig.config; routes?: { mode?: string; groups?: string[]; priority?: number | null; prefix_mode?: 'default' | 'required' | 'disabled'; custom_prefix?: string } }
    if (payload.config) demoPluginConfig.config = { ...demoPluginConfig.config, ...payload.config }
    if (payload.routes) {
      demoPluginConfig.routes = {
        ...demoPluginConfig.routes,
        configured: true,
        mode: payload.routes.mode ?? demoPluginConfig.routes.mode,
        groups: payload.routes.groups ?? demoPluginConfig.routes.groups,
        effective_mode: payload.routes.mode === 'default' ? demoPluginConfig.routes.default_mode : payload.routes.mode ?? demoPluginConfig.routes.effective_mode,
        effective_groups: payload.routes.mode === 'default' ? demoPluginConfig.routes.default_groups : payload.routes.groups ?? demoPluginConfig.routes.effective_groups,
        ...(payload.routes.priority === undefined ? {} : {
          priority: payload.routes.priority ?? demoPluginConfig.routes.declared_priority,
          priority_configured: payload.routes.priority !== null
        }),
        ...(payload.routes.prefix_mode === undefined ? {} : { prefix_mode: payload.routes.prefix_mode }),
        ...(payload.routes.custom_prefix === undefined ? {} : { custom_prefix: payload.routes.custom_prefix })
      }
      updateDemoPrefix()
    }
    return clone({
      ok: true,
      plugin_id: demoPluginConfig.plugin_id,
      config: demoPluginConfig.config,
      routes: demoPluginConfig.routes
    }) as T
  }

  if (method === 'GET' && pathname === '/api/v1/config') return clone(demoConfig) as T
  if (method === 'POST' && pathname === '/api/v1/notifications/test') {
    return { ok: true, sent: 1, failures: [], message: '演示：测试通知已发送给 1 位 Owner。' } as T
  }
  if (method === 'PATCH' && pathname === '/api/v1/config') {
    const payload = JSON.parse(String(init?.body ?? '{}')) as { config?: AppConfigData }
    if (payload.config) mergeConfig(demoConfig.config, payload.config)
    const defaults = (demoConfig.config.plugin_routes as { default: { mode: string; groups: string[] } }).default
    demoPluginConfig.routes.default_mode = defaults.mode
    demoPluginConfig.routes.default_groups = [...defaults.groups]
    updateDemoPrefix()
    if (demoPluginConfig.routes.mode === 'default') {
      demoPluginConfig.routes.effective_mode = defaults.mode
      demoPluginConfig.routes.effective_groups = [...defaults.groups]
    }
    return { ok: true, msg: '配置更新成功' } as T
  }

  if (method === 'GET' && pathname === '/api/v1/runtime/logs') {
    const requestedDate = url.searchParams.get('date')
    if (requestedDate) {
      const targetMs = Date.parse(`${requestedDate}T00:00:00`)
      const todayMs = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00`)
      const daysAgo = Number.isFinite(targetMs) ? Math.round((todayMs - targetMs) / 86400000) : 0
      // Demo: keep recent 14 days of deterministic archived logs; older dates are empty.
      if (daysAgo < 0 || daysAgo > 14) {
        return { logs: [], nextCursor: undefined } as T
      }
      const levelMap: Record<LogEntry['level'], RuntimeLog['level']> = {
        log: 'LOG',
        info: 'INFO',
        warning: 'WARN',
        error: 'ERROR',
        success: 'SUCCESS'
      }
      const seed = Math.max(1, daysAgo)
      const archived: RuntimeLog[] = Array.from({ length: 28 }, (_, idx) => {
        const entry = demoStreamLines[(idx + seed * 3) % demoStreamLines.length]!
        const hour = String(8 + Math.floor((idx * 14) / 28)).padStart(2, '0')
        const minute = String((idx * 17 + seed * 11) % 60).padStart(2, '0')
        const second = String((idx * 23 + seed * 7) % 60).padStart(2, '0')
        const time = `${hour}:${minute}:${second}`
        return {
          id: 10000 + seed * 100 + idx,
          kind: entry.source.toLowerCase() === 'system' ? 'system' : 'plugin',
          level: levelMap[entry.level] ?? 'INFO',
          date: requestedDate,
          time,
          source: entry.source,
          message: entry.message,
          raw: `[${requestedDate} ${time}] [${entry.source}] ${entry.message}`,
          traceId: `demo-${requestedDate}-${idx}`
        }
      })
      const source = url.searchParams.get('source')
      const logs = source && source !== 'ALL' ? archived.filter(item => item.source === source) : archived
      return { logs, nextCursor: undefined } as T
    }
    const response: RuntimeLogsResponse = { logs: clone(demoLogs), nextCursor: undefined }
    return response as T
  }

  if (method === 'GET' && pathname === '/api/v1/logs/sources') return clone(demoLogSources) as T

  if (method === 'GET' && pathname === '/api/v1/logs/runs') {
    return clone(demoLogRuns) as T
  }

  const runMatch = pathname.match(/^\/api\/v1\/logs\/runs\/([^/]+)$/)
  if (method === 'DELETE' && runMatch) {
    const runId = decodeURIComponent(runMatch[1]!)
    if (runId === 'latest') {
      throw new Error('当前正在写入的 latest.jsonl 不能删除。')
    }
    const index = demoLogRuns.findIndex(item => item.id === runId)
    if (index >= 0) demoLogRuns.splice(index, 1)
    return { ok: true, id: runId } as T
  }
  if (runMatch) {
    const runId = decodeURIComponent(runMatch[1]!)
    const today = new Date().toISOString().slice(0, 10)
    const data = Array.from({ length: 16 }, (_, idx) => ({
      ...demoStreamLines[idx % demoStreamLines.length]!,
      time: `${today} ${String(8 + Math.floor(idx / 4)).padStart(2, '0')}:${String((idx * 7) % 60).padStart(2, '0')}:${String((idx * 13) % 60).padStart(2, '0')}`
    }))
    return { id: runId, source: url.searchParams.get('source') ?? 'all', data } as T
  }

  if (method === 'GET' && pathname === '/api/v1/plugin-market/resolve') {
    const repository = url.searchParams.get('repository') ?? ''
    const [owner = 'unknown', repo = 'plugin'] = new URL(repository).pathname.split('/').filter(Boolean)
    // Demo: repos whose name mentions "draft" have no qualifying release.
    const qualifies = !/draft/i.test(repo)
    return {
      id: `${owner}.${repo}`.toLowerCase(),
      kind: 'plugin',
      name: repo.replace(/^ShiroBot\.Plugin\./i, ''),
      description: qualifies ? '演示：直接从仓库识别的插件，未收录在任何目录中。' : '演示：该仓库暂未提供符合规则的发布。',
      category: 'other',
      authors: [{ name: owner }],
      repository,
      license: qualifies ? 'MIT' : '',
      compatibility: { shirobot: '>=0.9.1', framework: 'net10.0' },
      deprecated: false,
      release: qualifies
        ? { version: '0.3.0', prerelease: false, publishedAt: '2026-09-20T08:00:00Z', pageUrl: null, downloadCount: 12, asset: { name: `${repo}.zip`, url: `${repository}/releases/download/v0.3.0/${repo}.zip`, size: 84000, digest: `sha256:${'6'.repeat(64)}` } }
        : { version: null, prerelease: false, publishedAt: null, pageUrl: null, downloadCount: null, asset: null },
      health: qualifies
        ? { status: 'available', message: '最新 Release 符合 Shirobot 发布规则。' }
        : { status: 'no-release', message: '未找到符合 Shirobot 规则的 Release（需要附带插件包与 sha256 校验）。' }
    } as T
  }

  if (method === 'GET' && pathname === '/api/v1/plugin-market/plugins') {
    const source = url.searchParams.get('source')
    const response = clone(demoMarketplace)
    // Demo: a third-party source serves a single community entry so switching is visible.
    if (source) {
      return { ...response, plugins: response.plugins.filter(plugin => plugin.id === 'rss'), source: { repository: source } } as T
    }
    return { ...response, source: { name: '官方源', repository: 'ShirokaProject/awesome-shirobot' } } as T
  }

  if (pathname === '/api/v1/system/update' && method === 'GET') {
    const available = demoOverview.bot_version !== 'v0.9.5'
    return {
      current_version: demoOverview.bot_version, latest_version: 'v0.9.5', update_available: available,
      asset_name: 'shirobot-host-linux-x64-self-contained.zip',
      release_url: 'https://github.com/ShirokaProject/ShiroBot/releases', release_notes: null,
      can_apply: available,
      reason: '演示模式：升级仅修改示例数据，不会下载文件或重启真实宿主。'
    } as T
  }

  if (pathname === '/api/v1/system/update' && method === 'POST') {
    demoOverview.bot_version = 'v0.9.5'
    if (demoOverview.runtime) demoOverview.runtime.version_tag = 'v0.9.5'
    return { ok: true, restarting: false, message: '演示：主程序已升级到 v0.9.5。' } as T
  }

  const powerMatch = pathname.match(/^\/api\/v1\/system\/(restart|shutdown)$/)
  if (method === 'POST' && powerMatch) {
    return { ok: true, message: `演示：已发送${powerMatch[1] === 'restart' ? '重启' : '关机'}指令。` } as T
  }

  if (method === 'GET' && pathname === '/api/v1/system/data/summary') {
    return clone({ ...demoDataMigrationSummary, entries: demoMigrationFiles }) as T
  }

  if (method === 'POST' && pathname === '/api/v1/system/data/import/upload') {
    return {
      upload_id: 'demo-upload-001',
      status: 'parsed',
      file_name: 'shirobot-backup-demo.zip',
      size: 2457600,
      manifest: {
        format_version: 1,
        host_version: demoOverview.bot_version,
        exported_at: new Date().toISOString()
      },
      contents: {
        entries: demoMigrationFiles,
        has_config: true,
        has_adapters: true,
        has_plugins: true,
        config_files: 1,
        adapter_files: 6,
        plugin_files: 18,
        total_files: 25,
        total_bytes: 6291456,
        adapters: ['ShiroBot.Adapter.OneBot'],
        plugins: ['Echo', 'Admin', 'Schedule']
      },
      warnings: []
    } as T
  }

  const dataImportConfirmMatch = pathname.match(/^\/api\/v1\/system\/data\/import\/([^/]+)\/confirm$/)
  if (method === 'POST' && dataImportConfirmMatch) {
    const payload = JSON.parse(String(init?.body ?? '{}')) as {
      mode?: 'replace' | 'merge'
      preserve_api_config?: boolean
      restart?: boolean
    }
    const mode: 'replace' | 'merge' = payload.mode === 'merge' ? 'merge' : 'replace'
    const pending = {
      mode,
      preserve_api_config: Boolean(payload.preserve_api_config),
      staged_at: new Date().toISOString(),
      source_file: 'shirobot-backup-demo.zip',
      has_config: true,
      has_adapters: true,
      has_plugins: true,
      config_files: 1,
      adapter_files: 6,
      plugin_files: 18,
      total_files: 25,
      total_bytes: 6291456,
      adapters: ['ShiroBot.Adapter.OneBot'],
      plugins: ['Echo', 'Admin', 'Schedule']
    }
    demoDataMigrationSummary.pending_import = pending
    return {
      ok: true,
      staged: true,
      restarting: Boolean(payload.restart),
      mode,
      preserve_api_config: pending.preserve_api_config,
      pending: clone(pending),
      message: payload.restart ? '演示：数据迁移包已暂存，正在重启宿主。' : '演示：数据迁移包已暂存，下次重启宿主后生效。'
    } as T
  }

  if (method === 'DELETE' && pathname === '/api/v1/system/data/import/pending') {
    const discarded = demoDataMigrationSummary.pending_import !== null
    demoDataMigrationSummary.pending_import = null
    return { ok: true, discarded, message: discarded ? '演示：已取消暂存的数据迁移任务。' : '当前没有待应用的数据迁移任务。' } as T
  }

  if (method === 'DELETE' && /^\/api\/v1\/system\/data\/import\/[^/]+$/.test(pathname)) {
    return { ok: true } as T
  }

  throw new Error(`Demo endpoint not implemented: ${method} ${pathname}`)
}

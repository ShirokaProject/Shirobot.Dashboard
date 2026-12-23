export interface PlatformFilter {
  id: string
  label: string
  icon: string
  description: string
  count: number
}

export const builtInPlatforms = [
  { id: 'qq', label: 'QQ', icon: 'platform_qq' },
  { id: 'telegram', label: 'Telegram', icon: 'platform_telegram' },
  { id: 'discord', label: 'Discord', icon: 'platform_discord' }
]

export function platformInfo(name: string) {
  const id = name.toLowerCase()
  return builtInPlatforms.find(platform => platform.id === id) ?? { id, label: name, icon: 'deployed_code' }
}

export interface PlatformScope {
  label: string
  text: string
  platforms: ReturnType<typeof platformInfo>[]
  hint?: string
  hintTitle?: string
}

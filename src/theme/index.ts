import { ref } from 'vue'

// Keep in sync with the themes in scripts/generate-theme.mjs (first one is the default).
export const colorThemes = [
  { key: 'paper', label: '纸墨', description: '暖白纸面与墨色主调，克制低对比色阶层次' },
  { key: 'chrome', label: 'Chrome', description: '冷灰白底与柔和投影，清晰的蓝色交互强调' }
] as const

export const colorModes = [
  { key: 'system', label: '自动' },
  { key: 'light', label: '浅色' },
  { key: 'dark', label: '深色' }
] as const

export const fontFamilies = [
  { key: 'source-han', label: '思源黑体', description: '统一使用 SourceHanSansSC 网页字体（默认）' },
  { key: 'maple', label: 'Maple Mono', description: '英文与数字使用 MapleMonoNormal，中文回退无衬线' },
  { key: 'system', label: '系统默认', description: '优先使用操作系统内置无衬线字体，加载更快' }
] as const

export type ColorThemeKey = (typeof colorThemes)[number]['key']
export type ColorModeKey = (typeof colorModes)[number]['key']
export type FontFamilyKey = (typeof fontFamilies)[number]['key']

export const DEFAULT_COLOR_THEME: ColorThemeKey = 'paper'
export const DEFAULT_COLOR_MODE: ColorModeKey = 'system'
export const DEFAULT_FONT_FAMILY: FontFamilyKey = 'source-han'

export const THEME_STORAGE_KEYS = {
  color: 'shirobot-color',
  mode: 'shirobot-mode',
  font: 'shirobot-font'
} as const

export function applyColorTheme(color: ColorThemeKey) {
  if (color === DEFAULT_COLOR_THEME) {
    delete document.documentElement.dataset.color
  } else {
    document.documentElement.dataset.color = color
  }
}

export function applyColorMode(mode: ColorModeKey) {
  if (mode === DEFAULT_COLOR_MODE) {
    delete document.documentElement.dataset.mode
  } else {
    document.documentElement.dataset.mode = mode
  }
}

export function applyFontFamily(font: FontFamilyKey) {
  if (font === DEFAULT_FONT_FAMILY) {
    delete document.documentElement.dataset.font
  } else {
    document.documentElement.dataset.font = font
  }
}

export function isColorThemeKey(value: string | null): value is ColorThemeKey {
  return colorThemes.some(theme => theme.key === value)
}

export function isColorModeKey(value: string | null): value is ColorModeKey {
  return colorModes.some(mode => mode.key === value)
}

export function isFontFamilyKey(value: string | null): value is FontFamilyKey {
  return fontFamilies.some(font => font.key === value)
}

function readSaved<T extends string>(key: string, guard: (value: string | null) => value is T, fallback: T): T {
  try {
    const saved = localStorage.getItem(key)
    if (guard(saved)) return saved
  } catch {
    // storage blocked: fall back to the default
  }
  return fallback
}

function persist(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // not persisted, still applied for this session
  }
}

/** Shared reactive theme preferences consumed by ThemeControls, ThemeModeSwitch, and Settings. */
export const activeColorTheme = ref<ColorThemeKey>(readSaved(THEME_STORAGE_KEYS.color, isColorThemeKey, DEFAULT_COLOR_THEME))
export const activeColorMode = ref<ColorModeKey>(readSaved(THEME_STORAGE_KEYS.mode, isColorModeKey, DEFAULT_COLOR_MODE))
export const activeFontFamily = ref<FontFamilyKey>(readSaved(THEME_STORAGE_KEYS.font, isFontFamilyKey, DEFAULT_FONT_FAMILY))

if (typeof document !== 'undefined') {
  applyColorTheme(activeColorTheme.value)
  applyColorMode(activeColorMode.value)
  applyFontFamily(activeFontFamily.value)
}

export function commitColorTheme(color: ColorThemeKey) {
  activeColorTheme.value = color
  applyColorTheme(color)
  persist(THEME_STORAGE_KEYS.color, color)
}

export function commitColorMode(mode: ColorModeKey) {
  activeColorMode.value = mode
  applyColorMode(mode)
  persist(THEME_STORAGE_KEYS.mode, mode)
}

export function commitFontFamily(font: FontFamilyKey) {
  activeFontFamily.value = font
  applyFontFamily(font)
  persist(THEME_STORAGE_KEYS.font, font)
}

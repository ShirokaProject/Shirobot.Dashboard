import { computed, reactive } from 'vue'

const STORAGE_KEY = 'shirobot.dashboard.prefs'

const DEMO_BUILD_ENABLED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true'
const DEFAULT_MULTI_BACKEND =
  Boolean(import.meta.env.VITE_API_BASE_URL) || import.meta.env.VITE_ENABLE_BACKEND_SWITCH === 'true'

export const terminalThemes = [
  { value: 'auto', label: '跟随面板', icon: 'computer' },
  { value: 'light', label: '浅色终端', icon: 'light_mode' },
  { value: 'dark', label: '深色终端', icon: 'dark_mode' }
] as const

export type LogTerminalTheme = (typeof terminalThemes)[number]['value']

export interface DashboardPreferences {
  /** Allow entering demo mode via `#demo` on the login page (effective only in demo-capable builds). */
  allowDemoHash: boolean
  /** Show multi-backend management on the login sidebar and top-bar switcher. */
  allowMultiBackend: boolean
  /** Console surface appearance on the running logs page: follow the panel or override its appearance. */
  logTerminalTheme: LogTerminalTheme
  /** Show recorded group and user IDs in message logs on the running logs page. */
  showLogIds: boolean
}

function readPreferences(): DashboardPreferences {
  const defaults: DashboardPreferences = {
    allowDemoHash: DEMO_BUILD_ENABLED,
    allowMultiBackend: DEFAULT_MULTI_BACKEND,
    logTerminalTheme: 'auto',
    showLogIds: false
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<Record<keyof DashboardPreferences, unknown>>
    return {
      allowDemoHash: typeof parsed.allowDemoHash === 'boolean' ? parsed.allowDemoHash : defaults.allowDemoHash,
      allowMultiBackend: typeof parsed.allowMultiBackend === 'boolean' ? parsed.allowMultiBackend : defaults.allowMultiBackend,
      logTerminalTheme: parsed.logTerminalTheme === 'light' || parsed.logTerminalTheme === 'dark'
        ? parsed.logTerminalTheme
        : defaults.logTerminalTheme,
      showLogIds: typeof parsed.showLogIds === 'boolean' ? parsed.showLogIds : defaults.showLogIds
    }
  } catch {
    return defaults
  }
}

function persistPreferences(prefs: DashboardPreferences) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Private browsing or quota errors: keep in-memory state for this session.
  }
}

export const dashboardPrefs = reactive<DashboardPreferences>(readPreferences())

export const demoHashAllowed = computed(() => DEMO_BUILD_ENABLED && dashboardPrefs.allowDemoHash)
export const multiBackendAllowed = computed(() => dashboardPrefs.allowMultiBackend)

export function setAllowDemoHash(value: boolean) {
  dashboardPrefs.allowDemoHash = value
  persistPreferences({ ...dashboardPrefs })
}

export function setAllowMultiBackend(value: boolean) {
  dashboardPrefs.allowMultiBackend = value
  persistPreferences({ ...dashboardPrefs })
}

export function setLogTerminalTheme(theme: LogTerminalTheme) {
  dashboardPrefs.logTerminalTheme = theme
  persistPreferences({ ...dashboardPrefs })
}

export function setShowLogIds(value: boolean) {
  dashboardPrefs.showLogIds = value
  persistPreferences({ ...dashboardPrefs })
}

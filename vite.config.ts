import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const allowedHosts = (env.VITE_ALLOWED_HOSTS ?? '')
    .split(',')
    .map(host => host.trim())
    .filter(Boolean)

  return {
    // Served by Shirobot under /dashboard/; the Pages build overrides it with the repo sub-path
    base: process.env.VITE_BASE ?? '/dashboard/',
    plugins: [vue()],
    define: {
      __DASHBOARD_VERSION__: JSON.stringify(pkg.version)
    },
    ...(allowedHosts.length ? { server: { allowedHosts } } : {}),
    build: {
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        onwarn(warning, warn) {
          if (warning.code === 'INVALID_ANNOTATION') return
          warn(warning)
        }
      }
    }
  }
})

import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const convexSiteUrl = env.VITE_CONVEX_SITE_URL || 'https://artful-boar-851.convex.site'

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      proxy: {
        '/r': {
          target: convexSiteUrl,
          changeOrigin: true,
        },
      },
    },
  }
})


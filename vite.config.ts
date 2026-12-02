import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react()],
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.account-data/**'] },
    proxy: { '/api': process.env.CHESS_DEV_API || 'http://127.0.0.1:8787' },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  }
})

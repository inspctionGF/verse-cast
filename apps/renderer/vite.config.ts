import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {
  VERSE_CAST_API_PORT,
  VERSE_CAST_RENDERER_PORT,
} from '../../packages/shared/src/ports.ts'

const apiOrigin = `http://127.0.0.1:${VERSE_CAST_API_PORT}`

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/output/',
  server: {
    host: true,
    port: VERSE_CAST_RENDERER_PORT,
    strictPort: true,
    proxy: {
      '/api': apiOrigin,
      '/uploads': apiOrigin,
      '/fonds': apiOrigin,
      '/ws': {
        target: `ws://127.0.0.1:${VERSE_CAST_API_PORT}`,
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
  },
})

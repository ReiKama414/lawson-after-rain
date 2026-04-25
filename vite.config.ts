import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/lawson-after-rain/',
  plugins: [react()],
  server: { port: 5178, host: 'localhost' },
  build: { chunkSizeWarningLimit: 2000 },
})

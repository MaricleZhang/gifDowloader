import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const proxy = { '/api': { target: process.env.API_ORIGIN || 'http://127.0.0.1:3000', timeout: 85000 } }
export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})

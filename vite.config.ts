import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' – чтобы приложение открывалось из любой папки сайта
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 1200 } })

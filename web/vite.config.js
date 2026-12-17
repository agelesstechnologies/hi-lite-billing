import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The Laravel API runs on :8010 (php artisan serve --port=8010).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: { '/api': 'http://127.0.0.1:8010' },
  },
})

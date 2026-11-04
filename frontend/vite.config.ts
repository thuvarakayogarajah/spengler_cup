import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from "@tailwindcss/vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),tailwindcss()],
  server: {
    proxy: {
      // changeOrigin: false keeps the browser's host so the backend's
      // origin check (CSRF protection) recognises its own site.
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Puerto fijo para convivir con GM Citytv (5173) y la API (3000) al mismo tiempo.
  // strictPort evita que Vite salte a otro puerto por accidente.
  server: {
    port: 5174,
    strictPort: true,
  },
})

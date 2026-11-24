import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Gerçek API: backend http://localhost:3000/api adresinde (openapi.yaml → servers).
// Vite sunucusu /api isteklerini oraya aktarır; böylece oturum çerezi aynı kökenden gelir.
// `npm run dev:mock` ile açıldığında istekleri MSW yakalar, backend gerekmez.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.API_URL ?? 'http://localhost:3000', changeOrigin: true },
    },
  },
})

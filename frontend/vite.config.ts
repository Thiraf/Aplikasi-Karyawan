import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Semua request /api & /uploads diteruskan ke API Gateway (satu origin, tanpa masalah CORS)
const GATEWAY = process.env.VITE_GATEWAY_URL || 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: GATEWAY },
      '/uploads': { target: GATEWAY },
    },
  },
});

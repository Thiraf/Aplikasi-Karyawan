import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Semua request /api diteruskan ke API Gateway (satu origin -> cookie sesi aman, tanpa CORS)
const GATEWAY = process.env.VITE_GATEWAY_URL || 'http://localhost:3000';

/** Security headers yang sama dengan konfigurasi Nginx production (deploy/nginx.conf.example). */
const baseHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // kamera hanya untuk aplikasi ini sendiri; fitur sensitif lain dimatikan
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/** CSP ketat untuk build production (dev server Vite butuh skrip inline untuk HMR). */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    headers: baseHeaders,
    proxy: {
      '/api': { target: GATEWAY },
    },
  },
  preview: {
    port: 4173,
    headers: { ...baseHeaders, 'Content-Security-Policy': CSP },
    proxy: {
      '/api': { target: GATEWAY },
    },
  },
  build: {
    sourcemap: false, // jangan publikasikan source code asli di production
  },
});

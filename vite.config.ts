import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A Vercel build without the API address would call /api on Vercel itself and fail at runtime.
if (process.env.VERCEL && !process.env.VITE_API_BASE_URL) {
  throw new Error('Set VITE_API_BASE_URL in Vercel, e.g. https://your-api.onrender.com/api');
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
    },
  },
});

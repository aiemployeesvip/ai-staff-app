import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Bind IPv4 explicitly: on Windows "localhost" resolves to ::1 only, and start-app.mjs checks 127.0.0.1.
    host: '127.0.0.1',
    open: true,
    // With VITE_API_URL=/api (see .env.local), the web app talks to the backend (npm run server) through here.
    proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true } },
  },
  preview: { proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true } } },
});

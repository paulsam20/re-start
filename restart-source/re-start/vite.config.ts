import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // three.js is lazy-loaded in its own chunk; it is large by nature.
    chunkSizeWarningLimit: 1000,
  },
});

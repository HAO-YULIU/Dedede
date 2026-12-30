import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 的網址在 /Dedede/ 底下，建置時用 VITE_BASE 指定
export default defineConfig({ base: process.env.VITE_BASE || '/', plugins: [react()], build: { chunkSizeWarningLimit: 1000 } });

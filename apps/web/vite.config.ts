import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://mirza-rd.github.io/CricAnyTime/
export default defineConfig({
  base: '/CricAnyTime/',
  plugins: [react()],
  server: { fs: { allow: ['../..'] } },
});

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// forwards /wandbox to the public compile service, the same way vercel.json does
const proxy = {
  '/wandbox': { target: 'https://wandbox.org', changeOrigin: true, rewrite: (p: string) => p.replace(/^\/wandbox/, '') },
};

export default defineConfig({ plugins: [react()], server: { proxy }, preview: { proxy } });

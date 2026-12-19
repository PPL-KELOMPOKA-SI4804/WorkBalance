import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor')) {
            return 'vendor-charts';
          }
          if (id.includes('radix-ui') || id.includes('@radix-ui') || id.includes('cmdk') || id.includes('sonner')) {
            return 'vendor-radix';
          }
          if (id.includes('@tanstack') || id.includes('@dnd-kit') || id.includes('react-day-picker') || id.includes('date-fns')) {
            return 'vendor-data-ui';
          }
          if (id.includes('framer-motion') || id.includes('/motion/') || id.includes('lucide-react')) {
            return 'vendor-motion-icons';
          }
          if (id.includes('/react-dom/') || id.includes('/react-router')) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
  preview: {
    port: 5174,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});

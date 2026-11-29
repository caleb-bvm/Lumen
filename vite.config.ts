import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { geminiPlugin } from './server/plugin';
import { pdfAssetsPlugin } from './server/pdfAssets';
import { nativeWindowsAssets } from './server/nativeWindowsAssets';

export default defineConfig({
  plugins: [geminiPlugin(), pdfAssetsPlugin(), nativeWindowsAssets(), react(), VitePWA({
    registerType: 'prompt',
    includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png', 'bible/*.json', 'bible/*.html'],
    manifest: {
      name: 'Lumen Church', short_name: 'Lumen', description: 'Cada momento, en su luz.',
      theme_color: '#101110', background_color: '#101110', display: 'standalone',
      start_url: '/', icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2}', 'pdf-assets/**/*'],
      maximumFileSizeToCacheInBytes: 8000000,
      navigateFallback: '/index.html',
      navigateFallbackDenylist: [/^\/api\//, /^\/ms-redirect\.html/, /^\/lumen-config\.json/],
      cleanupOutdatedCaches: true,
      skipWaiting: false,
      clientsClaim: true,
    },
  })],
  server: { port: 5173, strictPort: true, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**', '**/server/**'] } },
  preview: { 
    port: 4173, 
    strictPort: true,
    allowedHosts: true 
  },
});

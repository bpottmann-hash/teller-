import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`         → installierbare PWA (für GitHub Pages)
// `npm run build:preview` → eine einzelne HTML-Datei zur Vorschau
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    react(),
    mode === 'preview'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['icon.svg', 'icon-180.png'],
          manifest: {
            name: 'Teller – Ernährung & Fortschritt',
            short_name: 'Teller',
            description: 'Kalorien & Makros tracken, Rezepte, Fortschritt.',
            lang: 'de',
            start_url: './',
            scope: './',
            display: 'standalone',
            background_color: '#f4f6f1',
            theme_color: '#22a86b',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
          workbox: {
            globPatterns: ['**/*.{js,css,html,svg,png,wasm}'],
            maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
            runtimeCaching: [
              {
                urlPattern: /^https:\/\/images\.openfoodfacts\.org\//,
                handler: 'CacheFirst',
                options: { cacheName: 'off-images', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 } },
              },
            ],
          },
        }),
  ],
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
}));

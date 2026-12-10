import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// `npm run build`         → installierbare PWA (für GitHub Pages)
// `npm run build:preview` → eine einzelne HTML-Datei zur Vorschau
export default defineConfig(({ mode }) => ({
  base: './',
  resolve: mode === 'preview' ? { alias: { 'virtual:pwa-register': fileURLToPath(new URL('./src/stubs/pwa-register.ts', import.meta.url)) } } : undefined,
  plugins: [
    react(),
    mode === 'preview'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'prompt',
          injectRegister: false,
          includeAssets: ['icon.svg', 'icon-180.png'],
          manifest: {
            name: 'Teller – Ernährung & Fortschritt',
            short_name: 'Teller',
            description: 'Kalorien & Makros tracken, Rezepte, Fortschritt.',
            lang: 'de',
            start_url: './',
            scope: './',
            display: 'standalone',
            background_color: '#E9ECE6',
            theme_color: '#E9ECE6',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
          workbox: {
            globPatterns: ['**/*.{js,css,html,svg,png,wasm,woff2}'],
            // Startbilder holt iOS nur beim Hinzufügen zum Home-Bildschirm – nicht vorab cachen
            globIgnores: ['**/splash/**'],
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

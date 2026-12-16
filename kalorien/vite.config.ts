import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Relative Pfade: funktioniert unter /Apps/kalorien/ und /apps/kalorien/
const jetzt = new Date()
const zwei = (n: number) => String(n).padStart(2, '0')
const version = `${jetzt.getFullYear()}.${jetzt.getMonth() + 1}.${jetzt.getDate()}-${zwei(jetzt.getUTCHours())}${zwei(jetzt.getUTCMinutes())}`

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // Die große Bilderkennungs-Bibliothek wird erst bei Bedarf geladen
        // Schrift mit speichern → auch offline im neuen Look
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['**/transformers*.js', '**/fotoWorker*.js', '**/ort*.wasm', '**/*.wasm'],
        maximumFileSizeToCacheInBytes: 3_000_000,
        runtimeCaching: [
          {
            // Bilderkennung: Bibliothek beim ersten Gebrauch speichern → danach offline
            urlPattern: ({ url }) => url.pathname.includes('/assets/') && /\.(wasm|js|mjs)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'snapkcal-erkennung', expiration: { maxEntries: 20 } },
          },
        ],
      },
      includeAssets: ['favicon.svg', 'symbol-180.png', 'symbol-192.png', 'symbol-512.png'],
      manifest: {
        name: 'SnapKcal – Kalorien-Tracker',
        short_name: 'SnapKcal',
        description: 'Foto machen, kurz beschreiben, Kalorien schätzen lassen.',
        lang: 'de',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'symbol-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'symbol-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'symbol-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})

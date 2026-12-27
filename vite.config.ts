import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], maximumFileSizeToCacheInBytes: 5_000_000 },
      manifest: {
        name: 'Piano Basics',
        short_name: 'Piano Basics',
        description: 'Learn to read music at a real piano. Piano Basics listens through the microphone and waits for the right notes.',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#e8ecea',
        theme_color: '#0f5c46',
        categories: ['education', 'music'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // The detector tests take a few seconds here, but have passed 30 on a slow GitHub machine.
  test: { css: true, testTimeout: 90_000, include: ['tests/**/*.test.ts'] },
})

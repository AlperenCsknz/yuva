import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import paket from './package.json' with { type: 'json' };

export default defineConfig({
  base: './',
  define: { __SURUM__: JSON.stringify(paket.version) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,mp3,png,svg,webp}'], globIgnores: ['**/*{vietnamese,cyrillic}*'] },
      manifest: {
        name: 'Yuva', short_name: 'Yuva', description: 'Evin düzeni, birlikte daha kolay.', lang: 'tr',
        display: 'standalone', start_url: './', scope: './', background_color: '#F2F6F3', theme_color: '#F2F6F3',
        icons: [
          { src: 'logo-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'logo-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'logo-maske.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});

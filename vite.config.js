import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rawBase = process.env.VITE_BASE_PATH || '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        name: 'Prisma — Simulações de Ciências e Matemática',
        short_name: 'Prisma',
        description:
          'Prisma: simulações interativas de Ciências e Matemática para o Ensino Fundamental, prontas para projetor e modo offline.',
        lang: 'pt-BR',
        id: base,
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache apenas o shell essencial (HTMLs, ícones do shell, fonte latina e CSS/JS leves do Hub).
        // Chunks pesados de simulações, Three.js e texturas entram em cache sob demanda na primeira visita.
        globPatterns: [
          '**/*.html',
          'icons/favicon.svg',
          'icons/icon-192.png',
          'assets/*.css',
          'assets/*.woff2',
          'assets/*.js',
        ],
        globIgnores: [
          '**/eclipses_3d_prof_joao_guilherme_v2.html',
          'assets/three-*.js',
          'assets/OrbitControls-*.js',
          'assets/eclipses-*.{js,css}',
          'assets/solsticios-*.{js,css}',
          'assets/praticas-*.{js,css}',
          'assets/matematica-*.{js,css}',
          'assets/*3d-*.js',
          'assets/fisica-*.{js,css}',
          'assets/biologia-*.{js,css}',
          'assets/atomos-*.js',
          'assets/particulas-*.js',
          'assets/misturas-*.js',
          'assets/reacoes-*.js',
          'assets/previews-*.js',
          'assets/updates-*.js',
        ],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'prisma-assets',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\.(?:png|jpe?g|webp|svg|woff2?)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'prisma-media',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist',
    target: ['es2020', 'chrome87', 'edge88', 'firefox78', 'safari14'],
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        catalog: resolve(__dirname, 'simulacoes/index.html'),
        eclipses: resolve(__dirname, 'simulacoes/eclipses/index.html'),
        solsticios: resolve(__dirname, 'simulacoes/solsticios/index.html'),
        matematica: resolve(__dirname, 'simulacoes/matematica/index.html'),
        praticas: resolve(__dirname, 'simulacoes/praticas/index.html'),
      },
      output: {
        manualChunks(id) {
          if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) {
            return 'three';
          }
          return undefined;
        },
      },
    },
  },
});

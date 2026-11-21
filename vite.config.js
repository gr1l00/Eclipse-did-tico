import { copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rawBase = process.env.VITE_BASE_PATH || '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

/**
 * Copia o arquivo original de referência para `dist/` apenas durante o build,
 * mantendo-o intacto na raiz do repositório sem duplicá-lo no Git.
 */
function copyReferenceSimulation() {
  return {
    name: 'copy-reference-simulation',
    closeBundle() {
      const src = resolve(__dirname, 'eclipses_3d_prof_joao_guilherme_v2.html');
      const dest = resolve(__dirname, 'dist/eclipses_3d_prof_joao_guilherme_v2.html');
      if (existsSync(src)) {
        copyFileSync(src, dest);
      }
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    copyReferenceSimulation(),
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
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,woff2,json}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: null,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        catalog: resolve(__dirname, 'simulacoes/index.html'),
        eclipses: resolve(__dirname, 'simulacoes/eclipses/index.html'),
        solsticios: resolve(__dirname, 'simulacoes/solsticios/index.html'),
        matematica: resolve(__dirname, 'simulacoes/matematica/index.html'),
        praticas: resolve(__dirname, 'simulacoes/praticas/index.html'),
      },
    },
  },
});

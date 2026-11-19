import { copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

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
  base: './',
  plugins: [copyReferenceSimulation()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        eclipses: resolve(__dirname, 'simulacoes/eclipses/index.html'),
      },
    },
  },
});

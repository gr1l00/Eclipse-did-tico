import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const desktopDir = resolve(__dirname, '..');
const repoRoot = resolve(desktopDir, '..');

const webBuildSrc = resolve(repoRoot, 'dist');
const webBuildDest = resolve(desktopDir, 'web-dist');
const iconSrc = resolve(repoRoot, 'public', 'icons', 'icon-512.png');
const iconDest = resolve(desktopDir, 'build', 'icon.png');

if (!existsSync(resolve(webBuildSrc, 'index.html'))) {
  console.error(
    'Erro: build web não encontrado em dist/. Execute "npm run build" na raiz do repositório antes de empacotar o app desktop.'
  );
  process.exit(1);
}

rmSync(webBuildDest, { recursive: true, force: true });
cpSync(webBuildSrc, webBuildDest, { recursive: true });

if (existsSync(iconSrc)) {
  mkdirSync(dirname(iconDest), { recursive: true });
  copyFileSync(iconSrc, iconDest);
}

console.log(`Web build sincronizado em ${webBuildDest}`);

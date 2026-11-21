// Atualização do app desktop pelas GitHub Releases (electron-updater).
//
// Instalação automática funciona no instalador do Windows (NSIS) e no AppImage
// do Linux. No macOS (assinatura ad-hoc, sem Developer ID), no .deb e no .exe
// portátil o app só avisa que há versão nova e abre a página de download.
//
// Estados: idle → checking → up-to-date | available | error | unsupported
//          available → downloading → downloaded → (reinicia)
// Falhas de download voltam para "available" com `error` preenchido (permite tentar de
// novo); falha ao instalar vai para "install-error", cuja saída é a página de releases.

const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');

const RELEASES_URL = 'https://github.com/gr1l00/Eclipse-did-tico/releases/latest';
const APP_ORIGIN = 'app://prisma';
const DEV_URL = process.env.PRISMA_DEV_URL || '';
const BACKGROUND_CHECK_DELAY_MS = 10 * 1000;
const BACKGROUND_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

const DOWNLOAD_ERROR = 'Falha ao baixar a atualização.';
const INSTALL_ERROR = 'Não foi possível instalar a atualização. Baixe a versão nova pela página de download.';
const BROWSER_ERROR = 'Não foi possível abrir o navegador.';

const MAX_NOTE_ITEMS = 12;
const MAX_NOTE_LENGTH = 400;
const SECTION_LABELS = {
  added: 'Novidades',
  changed: 'Mudanças',
  fixed: 'Correções',
  removed: 'Removidos',
  deprecated: 'Em desuso',
  security: 'Segurança',
};

function fromCodePoint(code) {
  // Entidade fora do intervalo Unicode vira o caractere de substituição em vez de lançar erro.
  return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '\ufffd';
}

function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function toPlainText(html) {
  const text = decodeEntities(String(html).replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > MAX_NOTE_LENGTH ? `${text.slice(0, MAX_NOTE_LENGTH - 1)}…` : text;
}

/**
 * Converte as notas da release (HTML do GitHub, ou lista do electron-updater) em
 * seções com itens em texto puro. O renderer nunca recebe HTML.
 */
function parseReleaseNotes(raw) {
  if (Array.isArray(raw)) raw = raw.map((entry) => entry?.note || '').join('\n');
  if (typeof raw !== 'string' || !raw.trim()) return [];

  const sections = [];
  let current = null;
  let total = 0;
  const tokens = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>|<li[^>]*>([\s\S]*?)<\/li>/gi;
  for (const match of raw.matchAll(tokens)) {
    if (match[1] !== undefined) {
      const title = toPlainText(match[1]);
      current = { section: SECTION_LABELS[title.toLowerCase()] || title, items: [] };
      sections.push(current);
    } else if (total < MAX_NOTE_ITEMS) {
      // O CHANGELOG usa listas simples; listas aninhadas não são tratadas de forma especial.
      const item = toPlainText(match[2]);
      if (!item) continue;
      if (!current) {
        current = { section: '', items: [] };
        sections.push(current);
      }
      current.items.push(item);
      total += 1;
    }
  }
  return sections.filter((section) => section.items.length > 0);
}

function canAutoInstall() {
  if (!app.isPackaged) return false;
  if (process.platform === 'win32') return !process.env.PORTABLE_EXECUTABLE_DIR;
  if (process.platform === 'linux') return Boolean(process.env.APPIMAGE);
  return false;
}

let autoUpdater = null;
let state = {
  status: app.isPackaged ? 'idle' : 'unsupported',
  currentVersion: app.getVersion(),
  version: '',
  percent: 0,
  error: '',
  canAutoInstall: canAutoInstall(),
  // Novidades da versão nova, já em texto puro: [{ section, items: [string] }].
  notes: [],
};
let checking = null;
// Janela que pediu a atualização pelo menu: recebe os diálogos nativos de "pronto" e de erro.
let menuWindow = null;
let installing = false;

function setState(patch) {
  state = { ...state, ...patch };
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('updater:state', state);
  }
}

function errorMessage(error) {
  const text = String(error?.message || error || '');
  if (/ENOTFOUND|ETIMEDOUT|ECONNREFUSED|ECONNRESET|EAI_AGAIN|net::ERR_/i.test(text)) {
    return 'Sem conexão com a internet.';
  }
  return 'Não foi possível verificar atualizações.';
}

function failDownload(error) {
  if (state.status !== 'downloading') return; // o mesmo erro pode chegar pelo evento e pela promise
  console.error('[updater] download', error);
  const win = menuWindow;
  menuWindow = null;
  setState({ status: 'available', percent: 0, error: DOWNLOAD_ERROR });
  if (win) showDialog(win, { type: 'warning', title: 'Atualizações', message: DOWNLOAD_ERROR });
}

function failInstall(error) {
  if (!installing) return;
  console.error('[updater] install', error);
  installing = false;
  const win = menuWindow;
  menuWindow = null;
  setState({ status: 'install-error', error: INSTALL_ERROR });
  if (win) offerReleasesPage(win, INSTALL_ERROR);
}

function getUpdater() {
  if (autoUpdater) return autoUpdater;
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on('download-progress', (progress) => {
    if (state.status !== 'downloading') return;
    setState({ percent: Math.round(progress.percent || 0) });
  });
  autoUpdater.on('update-downloaded', (info) => {
    setState({ status: 'downloaded', version: info?.version || state.version, percent: 100, error: '' });
    if (menuWindow) {
      const win = menuWindow;
      menuWindow = null;
      promptRestart(win);
    }
  });
  autoUpdater.on('error', (error) => {
    // Erros da verificação são tratados em check(); aqui chegam os do download e da instalação.
    if (installing) failInstall(error);
    else if (state.status === 'downloading') failDownload(error);
    else if (state.status !== 'checking') console.error('[updater]', error);
  });
  return autoUpdater;
}

async function check() {
  if (!app.isPackaged) return state;
  if (['downloading', 'downloaded', 'install-error'].includes(state.status)) return state;
  if (checking) return checking;

  setState({ status: 'checking', error: '' });
  checking = (async () => {
    try {
      const result = await getUpdater().checkForUpdates();
      if (!result) {
        // O electron-updater devolve null quando não consegue atualizar este tipo de
        // instalação (por exemplo, Linux fora do AppImage e do .deb).
        setState({ status: 'unsupported' });
        return state;
      }
      const version = result.updateInfo?.version || '';
      if (result.isUpdateAvailable && version) {
        setState({ status: 'available', version, notes: parseReleaseNotes(result.updateInfo?.releaseNotes) });
      } else {
        setState({ status: 'up-to-date', version: '', notes: [] });
      }
    } catch (error) {
      console.error('[updater] check', error);
      setState({ status: 'error', error: errorMessage(error) });
    } finally {
      checking = null;
    }
    return state;
  })();
  return checking;
}

async function openReleasesPage() {
  try {
    await shell.openExternal(RELEASES_URL);
    return true;
  } catch (error) {
    console.error('[updater] openExternal', error);
    return false;
  }
}

async function openReleases() {
  const opened = await openReleasesPage();
  setState({ error: opened ? state.error : BROWSER_ERROR });
  return opened;
}

async function download() {
  if (state.status !== 'available') return state;
  if (!state.canAutoInstall) {
    const opened = await openReleasesPage();
    setState({ error: opened ? '' : BROWSER_ERROR });
    return state;
  }
  setState({ status: 'downloading', percent: 0, error: '' });
  getUpdater().downloadUpdate().catch(failDownload);
  return state;
}

function install() {
  if (state.status !== 'downloaded' || installing) return;
  installing = true;
  // isSilent=true: instala sem abrir o assistente do NSIS; forceRunAfter=true: reabre o app.
  // Se a instalação falhar (ex.: AppImage numa pasta sem permissão de escrita), o
  // electron-updater emite "error" e o app não fecha.
  setImmediate(() => {
    try {
      getUpdater().quitAndInstall(true, true);
    } catch (error) {
      failInstall(error);
    }
  });
}

function showDialog(win, options) {
  const target = win && !win.isDestroyed() ? win : undefined;
  return target ? dialog.showMessageBox(target, options) : dialog.showMessageBox(options);
}

async function offerReleasesPage(win, message) {
  const { response } = await showDialog(win, {
    type: 'warning',
    title: 'Atualizações',
    message,
    buttons: ['Abrir página de download', 'Fechar'],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) await openReleases();
}

async function promptRestart(win) {
  const { response } = await showDialog(win, {
    type: 'info',
    title: 'Atualização pronta',
    message: `O Prisma ${state.version} foi baixado.`,
    detail: 'Reinicie o app para concluir a atualização.',
    buttons: ['Reiniciar agora', 'Depois'],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) {
    menuWindow = win;
    install();
  }
}

/** Verificação manual pelo menu do app, com respostas em diálogos nativos. */
async function checkFromMenu(win) {
  if (!app.isPackaged) {
    await showDialog(win, {
      type: 'info',
      title: 'Atualizações',
      message: 'A verificação de atualizações só funciona no app instalado.',
    });
    return;
  }
  if (state.status === 'downloading') {
    menuWindow = win;
    return;
  }
  if (state.status === 'downloaded') {
    await promptRestart(win);
    return;
  }
  if (state.status === 'install-error') {
    await offerReleasesPage(win, INSTALL_ERROR);
    return;
  }

  await check();
  if (state.status === 'unsupported') {
    await offerReleasesPage(win, 'Esta instalação do Prisma não pode ser atualizada pelo app.');
  } else if (state.status === 'up-to-date') {
    await showDialog(win, {
      type: 'info',
      title: 'Atualizações',
      message: 'Você já tem a versão mais recente.',
      detail: `Prisma ${state.currentVersion}`,
    });
  } else if (state.status === 'error') {
    await showDialog(win, { type: 'warning', title: 'Atualizações', message: state.error });
  } else if (state.status === 'available') {
    const { response } = await showDialog(win, {
      type: 'info',
      title: 'Nova versão disponível',
      message: `O Prisma ${state.version} está disponível.`,
      detail: state.canAutoInstall
        ? `Você usa a versão ${state.currentVersion}. O download acontece em segundo plano, e você escolhe quando reiniciar.`
        : `Você usa a versão ${state.currentVersion}. A página de download será aberta no navegador.`,
      buttons: [state.canAutoInstall ? 'Baixar atualização' : 'Abrir página de download', 'Depois'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      if (state.canAutoInstall) menuWindow = win;
      await download();
    }
  }
}

/** Só o frame principal das páginas do próprio app pode acionar o atualizador. */
function isTrustedSender(event) {
  const frame = event.senderFrame;
  if (!frame || frame !== event.sender.mainFrame) return false;
  // Compara protocolo + host: para o esquema app:// o URL do Node devolve origin "null".
  const site = (url) => {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  };
  try {
    const sender = site(frame.url);
    return sender === APP_ORIGIN || (Boolean(DEV_URL) && sender === site(DEV_URL));
  } catch {
    return false;
  }
}

function handle(channel, fn) {
  ipcMain.handle(channel, (event) => {
    if (!isTrustedSender(event)) throw new Error('Origem não autorizada.');
    return fn();
  });
}

function initUpdater() {
  handle('updater:get-state', () => state);
  handle('updater:check', () => check());
  handle('updater:download', () => download());
  handle('updater:install', () => install());
  handle('updater:open-releases', () => openReleases());

  if (!app.isPackaged) return;
  setTimeout(() => check(), BACKGROUND_CHECK_DELAY_MS);
  setInterval(() => check(), BACKGROUND_CHECK_INTERVAL_MS);
}

module.exports = { initUpdater, checkFromMenu, parseReleaseNotes };

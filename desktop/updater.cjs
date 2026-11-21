// Atualização do app desktop pelas GitHub Releases (electron-updater).
//
// Instalação automática funciona no instalador do Windows (NSIS) e no AppImage
// do Linux. No macOS (assinatura ad-hoc, sem Developer ID), no .deb e no .exe
// portátil o app só avisa que há versão nova e abre a página de download.

const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');

const RELEASES_URL = 'https://github.com/gr1l00/Eclipse-did-tico/releases/latest';
const BACKGROUND_CHECK_DELAY_MS = 10 * 1000;
const BACKGROUND_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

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
};
let checking = null;
let promptOnDownloaded = null;

function setState(patch) {
  state = { ...state, ...patch };
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('updater:state', state);
  }
}

function errorMessage(error) {
  const text = String(error?.message || error || '');
  if (/ENOTFOUND|ETIMEDOUT|ECONNREFUSED|ECONNRESET|net::ERR_/i.test(text)) {
    return 'Sem conexão com a internet.';
  }
  return 'Não foi possível verificar atualizações.';
}

function getUpdater() {
  if (autoUpdater) return autoUpdater;
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on('download-progress', (progress) => {
    setState({ status: 'downloading', percent: Math.round(progress.percent || 0) });
  });
  autoUpdater.on('update-downloaded', (info) => {
    setState({ status: 'downloaded', version: info?.version || state.version, percent: 100 });
    if (promptOnDownloaded) {
      const win = promptOnDownloaded;
      promptOnDownloaded = null;
      promptRestart(win);
    }
  });
  autoUpdater.on('error', (error) => {
    // Erros durante o download chegam por aqui; os da verificação são tratados em check().
    if (state.status === 'downloading') {
      setState({ status: 'error', error: 'Falha ao baixar a atualização.' });
    } else if (state.status !== 'checking') {
      console.error('[updater]', error);
    }
  });
  return autoUpdater;
}

async function check() {
  if (!app.isPackaged) return state;
  if (['downloading', 'downloaded'].includes(state.status)) return state;
  if (checking) return checking;

  setState({ status: 'checking', error: '' });
  checking = (async () => {
    try {
      const result = await getUpdater().checkForUpdates();
      const version = result?.updateInfo?.version || '';
      if (result?.isUpdateAvailable && version) {
        setState({ status: 'available', version });
      } else {
        setState({ status: 'up-to-date', version: '' });
      }
    } catch (error) {
      console.error('[updater]', error);
      setState({ status: 'error', error: errorMessage(error) });
    } finally {
      checking = null;
    }
    return state;
  })();
  return checking;
}

async function download() {
  if (state.status !== 'available') return state;
  if (!state.canAutoInstall) {
    await shell.openExternal(RELEASES_URL);
    return state;
  }
  setState({ status: 'downloading', percent: 0 });
  getUpdater()
    .downloadUpdate()
    .catch((error) => {
      console.error('[updater]', error);
      setState({ status: 'error', error: 'Falha ao baixar a atualização.' });
    });
  return state;
}

function install() {
  if (state.status !== 'downloaded') return;
  // isSilent=true: instala sem abrir o assistente do NSIS; forceRunAfter=true: reabre o app.
  setImmediate(() => getUpdater().quitAndInstall(true, true));
}

function showDialog(win, options) {
  const target = win && !win.isDestroyed() ? win : undefined;
  return target ? dialog.showMessageBox(target, options) : dialog.showMessageBox(options);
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
  if (response === 0) install();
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
    promptOnDownloaded = win;
    return;
  }
  if (state.status === 'downloaded') {
    await promptRestart(win);
    return;
  }

  await check();
  if (state.status === 'up-to-date') {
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
        ? `Você usa a versão ${state.currentVersion}. A atualização é baixada em segundo plano.`
        : `Você usa a versão ${state.currentVersion}. A página de download será aberta no navegador.`,
      buttons: [state.canAutoInstall ? 'Baixar e instalar' : 'Abrir página de download', 'Depois'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      if (state.canAutoInstall) promptOnDownloaded = win;
      await download();
    }
  }
}

function initUpdater() {
  ipcMain.handle('updater:get-state', () => state);
  ipcMain.handle('updater:check', () => check());
  ipcMain.handle('updater:download', () => download());
  ipcMain.handle('updater:install', () => install());
  ipcMain.handle('updater:open-releases', () => shell.openExternal(RELEASES_URL));

  if (!app.isPackaged) return;
  setTimeout(() => check(), BACKGROUND_CHECK_DELAY_MS);
  setInterval(() => check(), BACKGROUND_CHECK_INTERVAL_MS);
}

module.exports = { initUpdater, checkFromMenu };

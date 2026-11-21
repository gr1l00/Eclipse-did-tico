const { app, BrowserWindow, Menu, net, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { initUpdater, checkFromMenu } = require('./updater.cjs');

const APP_SCHEME = 'app';
const APP_HOST = 'prisma';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const WEB_DIST_DIR = path.join(__dirname, 'web-dist');
const DEV_URL = process.env.PRISMA_DEV_URL || '';

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function resolveWebAsset(requestUrl) {
  let pathname = '/';
  try {
    const parsed = new URL(requestUrl);
    pathname = decodeURIComponent(parsed.pathname || '/');
  } catch {
    return null;
  }

  const normalized = pathname.replace(/^\/+/, '');
  let candidate = path.resolve(WEB_DIST_DIR, normalized || 'index.html');

  const relative = path.relative(WEB_DIST_DIR, candidate);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.join(candidate, 'index.html');
  }

  if (!fs.existsSync(candidate)) {
    return null;
  }

  return candidate;
}

function registerAppProtocol() {
  protocol.handle(APP_SCHEME, (request) => {
    const filePath = resolveWebAsset(request.url);
    if (!filePath) {
      return new Response('Arquivo não encontrado', { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).href);
  });
}

function isInternalUrl(url) {
  if (DEV_URL && url.startsWith(DEV_URL)) return true;
  return url.startsWith(`${APP_ORIGIN}/`) || url === APP_ORIGIN;
}

function buildAppMenu(win) {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about', label: 'Sobre o Prisma' },
              { label: 'Verificar atualizações…', click: () => checkFromMenu(win) },
              { type: 'separator' },
              { role: 'hide', label: 'Ocultar Prisma' },
              { role: 'hideOthers', label: 'Ocultar outros' },
              { role: 'unhide', label: 'Mostrar tudo' },
              { type: 'separator' },
              { role: 'quit', label: 'Sair do Prisma' },
            ],
          },
        ]
      : []),
    {
      label: 'Navegação',
      submenu: [
        {
          label: 'Início (Catálogo)',
          accelerator: 'CmdOrCtrl+H',
          click: () => {
            win.loadURL(DEV_URL || `${APP_ORIGIN}/index.html`);
          },
        },
        {
          label: 'Voltar',
          accelerator: 'Alt+Left',
          click: () => {
            if (win.webContents.navigationHistory.canGoBack()) {
              win.webContents.navigationHistory.goBack();
            }
          },
        },
        {
          label: 'Avançar',
          accelerator: 'Alt+Right',
          click: () => {
            if (win.webContents.navigationHistory.canGoForward()) {
              win.webContents.navigationHistory.goForward();
            }
          },
        },
        { type: 'separator' },
        { role: 'reload', label: 'Recarregar' },
        ...(isMac ? [] : [{ label: 'Verificar atualizações…', click: () => checkFromMenu(win) }]),
        ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Sair' }]),
      ],
    },
    {
      label: 'Visualização',
      submenu: [
        { role: 'togglefullscreen', label: 'Tela cheia' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Zoom padrão' },
        { role: 'zoomIn', label: 'Aumentar zoom' },
        { role: 'zoomOut', label: 'Diminuir zoom' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const iconCandidates = [
    path.join(WEB_DIST_DIR, 'icons', 'icon-512.png'),
    path.join(__dirname, 'build', 'icon.png'),
  ];
  const iconPath = iconCandidates.find((candidate) => fs.existsSync(candidate));
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'Prisma — Simulações de Ciências e Matemática',
    backgroundColor: '#ffffff',
    autoHideMenuBar: process.platform !== 'darwin',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  buildAppMenu(win);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!isInternalUrl(url)) {
      event.preventDefault();
      if (url.startsWith('http://') || url.startsWith('https://')) {
        shell.openExternal(url);
      }
    }
  });

  win.loadURL(DEV_URL || `${APP_ORIGIN}/index.html`);
  return win;
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  let mainWindow = null;

  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    registerAppProtocol();
    initUpdater();
    mainWindow = createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

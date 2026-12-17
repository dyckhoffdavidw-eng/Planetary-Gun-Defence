'use strict';

const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, dialog, shell } = require('electron');

const APP_ENTRY_URL = pathToFileURL(path.join(__dirname, 'index.html')).href;
const ALLOWED_EXTERNAL_URLS = new Set(['https://science.nasa.gov/mission/webb/']);

let mainWindow = null;

// Main-process exceptions are otherwise invisible in the portable build: log
// the full stack to the temp folder instead of only showing a generic dialog.
function logCrash(kind, error) {
  const message = `${new Date().toISOString()} ${kind}: ${error && error.stack ? error.stack : String(error)}\n`;
  try {
    fs.appendFileSync(path.join(os.tmpdir(), 'planetary-gun-defence-crash.log'), message);
  } catch {
    // Nothing more we can do if logging fails.
  }
  dialog.showErrorBox('Planetary Gun Defence error', message);
}

process.on('uncaughtException', (error) => logCrash('uncaughtException', error));
process.on('unhandledRejection', (reason) => logCrash('unhandledRejection', reason));

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1357,
    height: 1035,
    minWidth: 360,
    minHeight: 680,
    show: false,
    backgroundColor: '#080d0a',
    title: 'Planetary Gun Defence',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      navigateOnDragDrop: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (ALLOWED_EXTERNAL_URLS.has(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  const blockUnexpectedNavigation = (event, url) => {
    if (url !== APP_ENTRY_URL) event.preventDefault();
  };
  mainWindow.webContents.on('will-navigate', blockUnexpectedNavigation);
  mainWindow.webContents.on('will-redirect', blockUnexpectedNavigation);
  mainWindow.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  mainWindow.webContents.session.setPermissionCheckHandler(() => false);

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => app.quit());

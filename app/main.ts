import DiscordRPC from 'discord-rpc';
import { app, BrowserWindow, ipcMain, protocol, screen, shell } from 'electron';
import { autoUpdater } from 'electron-updater';
import * as fs from 'fs';
import * as path from 'path';
import * as handlers from './handlers';
import { baseUrl } from './helpers';
import { getMainLog, mainError, mainLog } from './helpers/logging';
import { setupIPC, watchMaps } from './ipc';
import { SendToUI } from './types';

const isDevelopment = !app.isPackaged;

const Config = require('electron-config');
const config = new Config();

let win: BrowserWindow | null = null;
const args = process.argv.slice(1);
const serve = args.some((val) => val === '--serve');

const showDevTools = process.argv.includes('--dev');

const sendToUI: SendToUI = (d: string, i?: any) => {
  mainLog(`Sending to UI: ${d} ${i ? JSON.stringify(i) : '(no data)'}`);
  win?.webContents.send(d, i);
};

let isIPCSetUp = false;

const handleSetup = async () => {
  // check for and load resources if they're not present
  sendToUI('version', require('./package.json').version);
  sendToUI('baseurl', baseUrl);

  if (!fs.existsSync(baseUrl + '/resources/.loaded')) {
    sendToUI('firstload');
    sendToUI('notify', {
      type: 'info',
      text: 'Loading resources for first time launch...',
    });
    const installed = await handlers.updateResources(sendToUI);
    watchMaps(sendToUI);
    sendToUI('notify', {
      type: installed ? 'success' : 'error',
      text: installed
        ? 'Spritesheets and game data have been installed.'
        : 'Some resources failed to install. They will be retried on next launch.',
    });
  }

  sendToUI('ready');

  // macOS re-runs this for every new window; the handlers below are app-wide
  if (isIPCSetUp) return;
  isIPCSetUp = true;

  // watch IPC stuff
  ipcMain.on('READY_CHECK', async () => {
    sendToUI('ready');
  });

  setupIPC(sendToUI);

  autoUpdater.on('update-available', () => {
    sendToUI('notify', {
      type: 'info',
      text: 'Update available for ModKit. Downloading...',
    });
  });

  autoUpdater.on('update-downloaded', () => {
    sendToUI('notify', {
      type: 'success',
      text: 'Update downloaded! It will be installed after next restart of ModKit.',
    });
  });

  autoUpdater.logger = getMainLog();
  autoUpdater.checkForUpdatesAndNotify();
};

async function createWindow(): Promise<BrowserWindow> {
  await app.whenReady();

  const opts = {
    show: false,
    icon: __dirname + '/favicon.ico',
    height: 0,
    width: 0,
    x: 0,
    y: 0,
  };

  Object.assign(opts, config.get('winBounds'));

  const size = screen.getPrimaryDisplay().workAreaSize;

  if (!opts.height) opts.height = size.height;
  if (!opts.width) opts.width = size.width;

  /*
  opts.x += 4;
  opts.y += 7;
  opts.width += 60;
  opts.height += 25;
  */

  win = new BrowserWindow({
    ...opts,
    minWidth: 1300,
    minHeight: 900,
    webPreferences: {
      nodeIntegration: true,
      webSecurity: false,
      contextIsolation: true,
      allowRunningInsecureContent: serve,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (!isDevelopment) {
    win.setMenu(null);
  }

  win.once('ready-to-show', () => {
    mainLog(`Showing window and running setup...`);
    win?.show();
    handleSetup();

    if (isDevelopment || showDevTools) {
      mainLog(`Showing dev tools...`);
      win?.webContents.openDevTools();
    }
  });

  // load intercepter for image loading
  protocol.interceptFileProtocol('lotr', (req, callback) => {
    const url = req.url.substr(7);
    callback({ path: path.normalize(baseUrl + url) });
  });

  win.webContents.setWindowOpenHandler(({ url }: any) => {
    shell.openExternal(url);
    mainLog(`Opening external url: ${url}`);
    return { action: 'deny' };
  });

  win.on('close', () => {
    mainLog(`Closing window and saving config...`);
    config.set('winBounds', win?.getBounds());
  });

  win.on('closed', () => {
    win = null;
  });

  if (serve) {
    mainLog(`Serving application (not running in prod mode)...`);
    const debug = require('electron-debug');
    debug();

    require('electron-reloader')(module);
    await win.loadURL('http://localhost:4200');
  } else {
    mainLog(`Loading production HTML...`);
    let pathIndex = './index.html';
    const fullPath = path.join(__dirname, pathIndex);
    const url = `file://${path.resolve(fullPath).replace(/\\/g, '/')}`;
    await win.loadURL(url);
  }

  return win;
}

try {
  mainLog(`Starting in ${isDevelopment ? 'dev' : 'prod'} mode...`);

  protocol.registerSchemesAsPrivileged([
    { scheme: 'lotr', privileges: { bypassCSP: true, supportFetchAPI: true } },
  ]);

  app.on('ready', createWindow);

  app.on('window-all-closed', () => {
    mainLog(`Closing all windows...`);
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    mainLog(`Activating...`);
    if (win === null) {
      createWindow();
    }
  });
} catch (e) {
  mainError(e);
  throw e;
}
const DISCORD_CLIENT_ID = '410478620096856064';

DiscordRPC.register(DISCORD_CLIENT_ID);

let startTimestamp: Date | undefined;

const rpc = new DiscordRPC.Client({ transport: 'ipc' });

const setActivity = () => {
  if (!rpc || !win) return;

  win.webContents
    .executeJavaScript('window.modTitle')
    .then(function (modTitle) {
      if (!modTitle) {
        rpc.clearActivity();
        startTimestamp = undefined;
        return;
      }

      if (!startTimestamp) startTimestamp = new Date();

      rpc.setActivity({
        startTimestamp,
        state: 'ModKit',
        details: `Working on ${modTitle}`,
        largeImageKey: 'game-image',
      });
    });
};

rpc.on('ready', function () {
  setActivity();

  setInterval(function () {
    setActivity();
  }, 15000);
});

rpc.login({ clientId: DISCORD_CLIENT_ID }).catch(function (err: any) {
  console.error(err);
});

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, protocol } from 'electron';
import { LibraryDatabase } from './services/database.js';
import { LibraryScanner } from './services/scanner.js';
import { TranscriptionService } from './services/transcriber.js';
import { registerAetherMediaProtocol } from './services/audioServer.js';
import { registerIpcHandlers } from './ipc/handlers.js';
import { VoxSocialService } from './services/voxSocial.js';
import { VoxWebServer } from './services/voxWebServer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Doit être appelé avant app.whenReady()
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'aether-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let db: LibraryDatabase | null = null;
let webServer: VoxWebServer | null = null;

function createWindow(): void {
  const preloadPath = path.resolve(__dirname, 'preload.cjs');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1000,
    minHeight: 680,
    backgroundColor: '#05050A',
    title: 'VOX — Your Voice. Your World.',
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.resolve(__dirname, '..', '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  const userDataDir = app.getPath('userData');
  const dbPath = path.join(userDataDir, 'aether-library.sqlite');
  const artworkCacheDir = path.join(userDataDir, 'artwork-cache');
  const transcodeCacheDir = path.join(userDataDir, 'transcode-cache');
  const modelsCacheDir = path.join(userDataDir, 'whisper-models');
  const voxMediaDir = path.join(userDataDir, 'vox-media');
  const distDir = path.resolve(__dirname, '..', '..', 'dist');

  db = new LibraryDatabase(dbPath);
  const vox = new VoxSocialService(db.getConnection(), voxMediaDir);
  const scanner = new LibraryScanner(db, artworkCacheDir);
  const transcriber = new TranscriptionService(db, modelsCacheDir);

  webServer = new VoxWebServer(
    db,
    vox,
    distDir,
    voxMediaDir,
    artworkCacheDir,
    transcodeCacheDir
  );
  await webServer.start(4310).catch(() => null);

  registerAetherMediaProtocol(db, artworkCacheDir, transcodeCacheDir, voxMediaDir);
  registerIpcHandlers({
    db,
    vox,
    scanner,
    transcriber,
    artworkCacheDir,
    transcodeCacheDir,
    modelsCacheDir,
    getWebPort: () => webServer?.getPort() ?? null,
    getWindow: () => mainWindow,
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  webServer?.stop();
  db?.close();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

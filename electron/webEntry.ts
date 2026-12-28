import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LibraryDatabase } from './services/database.js';
import { RadioDatabase } from './services/radioDatabase.js';
import { seedVerifiedRadios } from './services/radioSeed.js';
import { VoxSocialService } from './services/voxSocial.js';
import { VoxWebServer } from './services/voxWebServer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getDefaultUserDataDir(): string {
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'aether-audio');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'aether-audio');
  }
  return path.join(os.homedir(), '.config', 'aether-audio');
}

const userDataDir = process.env.VOX_DATA_DIR || getDefaultUserDataDir();
const dbPath = path.join(userDataDir, 'aether-library.sqlite');
const radioDbPath = path.join(userDataDir, 'resono-radio.sqlite');
const artworkCacheDir = path.join(userDataDir, 'artwork-cache');
const transcodeCacheDir = path.join(userDataDir, 'transcode-cache');
const voxMediaDir = path.join(userDataDir, 'vox-media');
const distDir = path.resolve(__dirname, '..', '..', 'dist');

const db = new LibraryDatabase(dbPath);
const radioDb = new RadioDatabase(radioDbPath);
const seeded = seedVerifiedRadios(radioDb);
if (seeded.inserted > 0) {
  console.log(`RESONO RADIO initialisé : ${seeded.inserted} stations vérifiées insérées.`);
}
const vox = new VoxSocialService(db.getConnection(), voxMediaDir);
const srv = new VoxWebServer(db, vox, distDir, voxMediaDir, artworkCacheDir, transcodeCacheDir, radioDb);

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
srv.start(port, host).then((bound) => {
  console.log(`VOX Web Server actif sur http://${host}:${bound}`);
});

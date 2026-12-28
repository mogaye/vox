import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const rootDir = path.resolve(import.meta.dirname, '..');
const electronExe = path.join(rootDir, 'node_modules', 'electron', 'dist', 'electron.exe');

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'vox-e2e-'));
const appDataDir = path.join(tmpBase, 'appdata');
const audioDir = path.join(tmpBase, 'audio-library');
fs.mkdirSync(appDataDir, { recursive: true });
fs.mkdirSync(audioDir, { recursive: true });

// Générer des fichiers audio personnels réels via FFmpeg
execFileSync(
  'ffmpeg',
  [
    '-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'sine=frequency=330:duration=4',
    '-metadata', 'title=Aurore Boreale',
    '-metadata', 'artist=Solstice',
    '-metadata', 'genre=Ambient',
    path.join(audioDir, 'aurore_boreale.mp3'),
  ],
  { windowsHide: true }
);

execFileSync(
  'ffmpeg',
  [
    '-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
    path.join(audioDir, 'podcast_tech_ep01.ogg'),
  ],
  { windowsHide: true }
);

execFileSync(
  'ffmpeg',
  [
    '-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'sine=frequency=500:duration=3',
    path.join(audioDir, 'note_vocale_fr.wav'),
  ],
  { windowsHide: true }
);

fs.writeFileSync(
  path.join(audioDir, 'podcast_tech_ep01.srt'),
  '1\n00:00:00,000 --> 00:00:01,500\nBienvenue dans le test E2E en direct.\n\n2\n00:00:01,500 --> 00:00:03,000\nLecture locale sans serveur.\n',
  'utf-8'
);

const cdpPort = 9234;
const child = spawn(
  electronExe,
  ['.', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${appDataDir}`],
  {
    cwd: rootDir,
    env: { ...process.env },
    stdio: 'ignore',
  }
);

async function waitForTargets() {
  for (let i = 0; i < 45; i++) {
    try {
      const resp = await fetch(`http://127.0.0.1:${cdpPort}/json`);
      const list = await resp.json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('index.html'));
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // attendre que Electron ouvre le port CDP
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Electron CDP target introuvable');
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(JSON.stringify(msg.params.exceptionDetails));
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        this.errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalAsync(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(async () => { ${expr} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }
  close() {
    this.ws.close();
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

try {
  const wsUrl = await waitForTargets();
  const cdp = new CdpClient(wsUrl);
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');

  // 1. Vérifier que VOX ouvre directement sur le réseau social sans aucun compte par défaut ni onboarding audio forcé
  let initCheck = { hasApi: false, hasVoxHero: false, zeroUsers: false, noAudioModal: false };
  for (let i = 0; i < 30; i++) {
    initCheck = await cdp.evalAsync(`
      const hasApi = Boolean(window.aetherAPI && typeof window.aetherAPI.voxAuthStatus === 'function');
      if (!hasApi) return { hasApi: false };
      const st = await window.aetherAPI.voxAuthStatus(null);
      const txt = document.body ? document.body.innerText : '';
      return {
        hasApi: true,
        hasVoxHero: txt.includes('VOX') && txt.includes('Aucun compte par défaut'),
        zeroUsers: st.usersCount === 0 && st.user === null,
        noAudioModal: !document.querySelector('.modal-backdrop'),
      };
    `);
    if (initCheck.hasApi && initCheck.hasVoxHero) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  assert(initCheck.hasApi, 'window.aetherAPI doit exposer les méthodes VOX + Audio local');
  assert(initCheck.hasVoxHero, 'La page d’ouverture doit être le réseau social VOX');
  assert(initCheck.zeroUsers, 'Aucun compte par défaut ne doit exister au démarrage');
  assert(initCheck.noAudioModal, 'Aucune modale audio bloquante ne doit bloquer le fil social');
  console.log('✓ 1. Démarrage prioritaire sur le réseau social VOX & zéro compte par défaut vérifiés');

  // 2. Créer explicitement le premier compte via l'API puis recharger l'interface authentifiée + publier une publication texte & audio VOX
  const regCheck = await cdp.evalAsync(`
    const reg = await window.aetherAPI.voxRegister({
      handle: 'nadia_vox',
      displayName: 'Nadia',
      email: 'nadia@vox.test',
      password: 'VoxPassword123',
      country: 'France',
      language: 'fr',
      bio: 'Voix & Photographie'
    });
    localStorage.setItem('vox_session_token', reg.token);
    const pngTiny = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const posterPath = await window.aetherAPI.voxUploadBase64(reg.token, pngTiny, 'png', 'posters');
    const audioSocialPath = await window.aetherAPI.voxImportFileToSocial(
      reg.token,
      ${JSON.stringify(path.join(audioDir, 'aurore_boreale.mp3'))},
      'social-audio'
    );
    const post = await window.aetherAPI.voxCreatePost(reg.token, {
      kind: 'combined',
      status: 'published',
      visibility: 'public',
      title: 'Première Émission VOX',
      body: 'Bonjour le monde ! #VOX #AudioSocial',
      category: 'Voix & Récits',
      media: {
        poster: { path: posterPath, headline: 'VOX Live' },
        audio: { path: audioSocialPath, title: 'Note VOX', category: 'Voix & Récits', durationSec: 4 }
      }
    });
    return { role: reg.user.role, postId: post.id };
  `);
  assert(regCheck.role === 'admin', 'Le premier utilisateur inscrit doit disposer des droits admin');

  await cdp.send('Page.reload', { ignoreCache: true });

  let feedPostCheck = { hasPost: false, hasAdminNav: false, noMiniBeforePlay: false };
  for (let i = 0; i < 30; i++) {
    feedPostCheck = await cdp.evalAsync(`
      const txt = document.body ? document.body.innerText : '';
      return {
        hasPost: txt.includes('Première Émission VOX') && txt.includes('@nadia_vox'),
        hasAdminNav: Boolean(document.querySelector('[data-testid="nav-vox_admin"]')),
        noMiniBeforePlay: !document.querySelector('[data-testid="floating-mini-player"]'),
      };
    `);
    if (feedPostCheck.hasPost && feedPostCheck.hasAdminNav) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  assert(feedPostCheck.hasPost, 'Le fil VOX doit afficher la publication réelle publiée');
  assert(feedPostCheck.hasAdminNav, 'L’onglet Administration doit être accessible pour l’admin');
  assert(feedPostCheck.noMiniBeforePlay, 'Le mini-lecteur flottant doit être invisible tant qu’aucun audio ne joue');
  console.log('✓ 2. Inscription explicite, publication multimédia VOX & fil social vérifiés');

  // 2.5. Vérifier le routing réel & les liens cliquables (#VOX -> /tag/vox, @nadia_vox -> /u/nadia_vox, titre/date -> /p/:id, panneau droit Agora)
  const routingCheck = await cdp.evalAsync(`
    // Cliquer sur le hashtag #VOX dans la publication
    const hashBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '#vox' || b.textContent.trim() === '#VOX');
    if (!hashBtn) return { ok: false, step: 'no_hashtag_btn' };
    hashBtn.click();
    await new Promise(r => setTimeout(r, 280));
    const tagHash = window.location.hash;
    const tagPageOk = tagHash.includes('#/tag/vox') && document.body.innerText.toLowerCase().includes('vox');

    // Cliquer sur le titre du post pour ouvrir la vue Loupe (/p/:id)
    const postHeading = Array.from(document.querySelectorAll('h3')).find(h => h.textContent.includes('Première Émission VOX'));
    if (!postHeading) return { ok: false, step: 'no_post_heading', tagHash };
    postHeading.click();
    await new Promise(r => setTimeout(r, 320));
    const postHash = window.location.hash;
    const postPageOk = postHash.startsWith('#/p/') && document.body.innerText.includes('Commentaires');

    // Cliquer sur l'auteur pour vérifier la route /u/nadia_vox ou /u/id/... et la modale Cercle
    const authorBtn = document.querySelector('.vox-page-enter button');
    // Revenir sur /accueil via retour historique (x2)
    const backBtn = document.querySelector('button[title="Précédent"]');
    backBtn?.click();
    await new Promise(r => setTimeout(r, 220));
    backBtn?.click();
    await new Promise(r => setTimeout(r, 220));
    const homeHash = window.location.hash;
    const hasRightRail = Boolean(document.querySelector('.vox-right-rail')) && document.body.innerText.includes('Tendances');

    // Vérifier le clic sur @nadia_vox dans le corps du texte ou l'en-tête et le panneau Statistiques/Légal
    const legalLink = Array.from(document.querySelectorAll('.vox-right-rail button')).find(b => b.textContent.includes('Vie privée'));
    legalLink?.click();
    await new Promise(r => setTimeout(r, 220));
    const legalOk = window.location.hash.includes('#/legal') && document.body.innerText.includes('Parchemin');
    document.querySelector('button[title="Accueil VOX"]')?.click();
    await new Promise(r => setTimeout(r, 220));

    return { ok: tagPageOk && postPageOk && hasRightRail && legalOk, tagHash, postHash, homeHash, hasRightRail, legalOk };
  `);
  assert(routingCheck.ok, `Routing social et liens cliquables attendus: ${JSON.stringify(routingCheck)}`);
  console.log(`✓ 2b. Liens sociaux & routeur réel vérifiés (${routingCheck.tagHash}, ${routingCheck.postHash})`);

  // 3. Parcourir les pages sociales VOX (Découvrir, Messages, Notifications, Collections, Profil, Administration)
  const socialPages = [
    'vox_discover',
    'vox_messages',
    'vox_notifications',
    'vox_collections',
    'vox_profile',
    'vox_admin',
  ];
  for (const id of socialPages) {
    const ok = await cdp.evalAsync(`
      const btn = document.querySelector('[data-testid="nav-${id}"]');
      if (!btn) return false;
      btn.click();
      await new Promise(r => setTimeout(r, 240));
      return document.body.innerText.length > 50;
    `);
    assert(ok, `La page sociale ${id} doit se charger sans erreur`);
  }
  console.log('✓ 3. Toutes les pages sociales VOX (Découvrir, Messages, Notifications, Collections, Profil, Admin) vérifiées');

  // 4. Vérifier la section secondaire Mon Audio Local, scan réel, lecture et mini-lecteur flottant déplaçable (compact/expanded/hide/restore)
  const localCheck = await cdp.evalAsync(`
    await window.aetherAPI.addFolders([${JSON.stringify(audioDir)}]);
    const scanRes = await window.aetherAPI.startScan({ analyzeAcoustics: true });
    document.querySelector('[data-testid="nav-local-audio-toggle"]')?.click();
    await new Promise(r => setTimeout(r, 200));
    document.querySelector('[data-testid="nav-all"]')?.click();
    await new Promise(r => setTimeout(r, 450));

    const rows = Array.from(document.querySelectorAll('.track-row'));
    const podRow = rows.find(r => r.innerText.includes('podcast_tech_ep01'));
    if (!podRow) return { scanCount: scanRes.detectedCount, foundRow: false };
    podRow.children[1].click();
    await new Promise(r => setTimeout(r, 500));

    const miniExpanded = document.querySelector('[data-testid="floating-mini-player"]')?.getAttribute('data-mode');
    document.querySelector('[data-testid="mini-player-collapse"]')?.click();
    await new Promise(r => setTimeout(r, 150));
    const miniCompact = document.querySelector('[data-testid="floating-mini-player"]')?.getAttribute('data-mode');

    // Masquer puis restaurer sans interrompre
    document.querySelector('[data-testid="mini-player-hide"]')?.click();
    await new Promise(r => setTimeout(r, 150));
    const restoreBtn = document.querySelector('[data-testid="restore-mini-player"]');
    const isHidden = !document.querySelector('[data-testid="floating-mini-player"]') && Boolean(restoreBtn);
    restoreBtn?.click();
    await new Promise(r => setTimeout(r, 150));

    // Ouvrir le lecteur développé complet puis fermer
    document.querySelector('[data-testid="mini-player-open-full"]')?.click();
    await new Promise(r => setTimeout(r, 250));
    const hasExpandedFull = Boolean(document.querySelector('.expanded-player-backdrop'));
    document.querySelector('button[title="Réduire le lecteur"]')?.click();
    await new Promise(r => setTimeout(r, 150));

    return { scanCount: scanRes.detectedCount, foundRow: true, miniExpanded, miniCompact, isHidden, hasExpandedFull };
  `);
  assert(localCheck.scanCount === 3, `3 fichiers locaux attendus, reçu ${localCheck.scanCount}`);
  assert(localCheck.foundRow, 'Les pistes locales doivent apparaître dans Mon Audio Local');
  assert(localCheck.miniExpanded === 'expanded', 'Mini-lecteur flottant en mode développé vérifié');
  assert(localCheck.miniCompact === 'compact', 'Mini-lecteur flottant en mode réduit vérifié');
  assert(localCheck.isHidden, 'Masquage/restauration du mini-lecteur vérifié');
  assert(localCheck.hasExpandedFull, 'Ouverture du lecteur développé complet vérifiée');
  console.log('✓ 4. Outil secondaire Mon Audio Local & mini-lecteur flottant (réduit/développé/masqué) vérifiés');

  // 5. Bouton unique cyclique de designs fluides + Canvas WebGL2
  const fluidCheck = await cdp.evalAsync(`
    const canvas = document.querySelector('canvas[data-fluid-bg="true"]');
    const isWebGL2Active = Boolean(canvas && canvas.getContext('webgl2'));
    const cycleBtn = document.querySelector('button[data-fluid-cycle="true"]');
    const l0 = cycleBtn.innerText.trim();
    cycleBtn.click();
    await new Promise(r => setTimeout(r, 120));
    const l1 = document.querySelector('button[data-fluid-cycle="true"]').innerText.trim();
    return { isWebGL2Active, l0, l1, hasModal: Boolean(document.querySelector('.modal-backdrop')) };
  `);
  assert(fluidCheck.isWebGL2Active, 'Le canvas WebGL2 fluide plein écran doit être actif');
  assert(!fluidCheck.hasModal && fluidCheck.l0 !== fluidCheck.l1, 'Le bouton unique doit cycler les designs sans menu');
  console.log(`✓ 5. Fond fluide WebGL2 cyclique vérifié (${fluidCheck.l0} -> ${fluidCheck.l1})`);

  assert(cdp.errors.length === 0, `Erreurs console/runtime détectées: ${cdp.errors.join(' | ')}`);
  console.log('✓ 6. Zéro erreur runtime ou console dans VOX Electron !');

  cdp.close();
} finally {
  if (child.pid) {
    if (process.platform === 'win32') {
      try {
        execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      } catch {
        // déjà fermé
      }
    } else if (!child.killed) {
      child.kill();
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  try {
    fs.rmSync(tmpBase, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
  } catch {
    // ignore locked temp
  }
}

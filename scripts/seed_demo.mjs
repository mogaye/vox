import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const projectRoot = path.resolve(import.meta.dirname, '..');
const distServices = path.join(projectRoot, 'dist-electron', 'electron', 'services');

if (!fs.existsSync(path.join(distServices, 'voxSocial.js'))) {
  execFileSync('npm', ['run', 'build:electron'], { cwd: projectRoot, stdio: 'inherit', shell: true });
}

const { LibraryDatabase } = await import(pathToFileURL(path.join(distServices, 'database.js')).href);
const { VoxSocialService } = await import(pathToFileURL(path.join(distServices, 'voxSocial.js')).href);

function getDefaultUserDataDir() {
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'aether-audio');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'aether-audio');
  }
  return path.join(os.homedir(), '.config', 'aether-audio');
}

const assetsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vox-demo-assets-'));

function buildPosixFallbackAssets(outDir) {
  const pngTinyBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const pngBuf = Buffer.from(pngTinyBase64, 'base64');
  const names = [
    'av_camille.png', 'av_tarek.png', 'av_elena.png', 'av_kenji.png', 'av_amina.png',
    'av_lucas.png', 'av_sofia.png', 'av_noah.png', 'av_leila.png', 'av_hugo.png',
    'cov_camille.jpg', 'cov_tarek.jpg', 'cov_elena.jpg',
    'ph_dunes.jpg', 'ph_fjord.jpg', 'ph_ocean.jpg', 'ph_night.jpg',
    'poster_festival.png', 'poster_typo.png', 'poster_archi.png',
    'aud_cov_1.png', 'aud_cov_2.png',
  ];
  for (const n of names) {
    fs.writeFileSync(path.join(outDir, n), pngBuf);
  }
  for (const aud of ['aud_chronique.mp3', 'aud_poeme.mp3', 'aud_kyoto.mp3', 'aud_ambient.mp3']) {
    execFileSync(
      'ffmpeg',
      ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', path.join(outDir, aud)],
      { windowsHide: true }
    );
  }
}

try {
  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      ['-ExecutionPolicy', 'Bypass', '-File', path.join(projectRoot, 'scripts', 'gen_demo_assets.ps1'), '-OutDir', assetsDir],
      { stdio: 'inherit', windowsHide: true }
    );
  } else {
    buildPosixFallbackAssets(assetsDir);
  }

  const userDataDir = process.env.VOX_DATA_DIR || getDefaultUserDataDir();
  const dbPath = path.join(userDataDir, 'aether-library.sqlite');
  const voxMediaDir = path.join(userDataDir, 'vox-media');

  const db = new LibraryDatabase(dbPath);
  const vox = new VoxSocialService(db.getConnection(), voxMediaDir);

  const pwd = 'VoxTest2026!';
  const defs = [
    {
      handle: 'camille_vox',
      displayName: 'Camille Laurent',
      email: 'camille@vox.test',
      country: 'France',
      language: 'fr',
      bio: 'Directrice artistique & créatrice de podcasts narratifs à Lyon. #Podcasts #Photographie',
      avatar: 'av_camille.png',
      cover: 'cov_camille.jpg',
    },
    {
      handle: 'tarek_son',
      displayName: 'Tarek Benali',
      email: 'tarek@vox.test',
      country: 'Maroc',
      language: 'fr',
      bio: 'Sound designer & compositeur ambient à Rabat. #Musique #Synth',
      avatar: 'av_tarek.png',
      cover: 'cov_tarek.jpg',
    },
    {
      handle: 'elena_atelier',
      displayName: 'Elena Rossi',
      email: 'elena@vox.test',
      country: 'Italie',
      language: 'fr',
      bio: 'Graphiste affiches & typographie contemporaine. #Design #Posters',
      avatar: 'av_elena.png',
      cover: 'cov_elena.jpg',
    },
    {
      handle: 'kenji_sound',
      displayName: 'Kenji Takahashi',
      email: 'kenji@vox.test',
      country: 'Japon',
      language: 'en',
      bio: 'Field recording & acoustic landscapes from Kyoto. #Audio #World',
      avatar: 'av_kenji.png',
    },
    {
      handle: 'amina_ecrit',
      displayName: 'Amina Diallo',
      email: 'amina@vox.test',
      country: 'Sénégal',
      language: 'fr',
      bio: 'Poésie orale, chroniques littéraires et lectures audio à Dakar. #Littérature #Voix',
      avatar: 'av_amina.png',
    },
    {
      handle: 'lucas_dev',
      displayName: 'Lucas Meyer',
      email: 'lucas@vox.test',
      country: 'Allemagne',
      language: 'fr',
      bio: 'Conférences tech, logiciel libre & acoustique numérique. #Tech #Apprentissage',
      avatar: 'av_lucas.png',
    },
    {
      handle: 'sofia_luz',
      displayName: 'Sofía Mendoza',
      email: 'sofia@vox.test',
      country: 'Espagne',
      language: 'es',
      bio: 'Fotografía urbana nocturna & crónicas culturales. #Photographie #Culture',
      avatar: 'av_sofia.png',
    },
    {
      handle: 'noah_cinema',
      displayName: 'Noah Reed',
      email: 'noah@vox.test',
      country: 'Canada',
      language: 'en',
      bio: 'Independent documentary producer & sound essays. #Podcasts #Cinéma',
      avatar: 'av_noah.png',
    },
    {
      handle: 'leila_voix',
      displayName: 'Leila Mansour',
      email: 'leila@vox.test',
      country: 'Tunisie',
      language: 'ar',
      bio: 'Chroniques radio, entretiens culturels & poésie sonore. #Culture #Radio',
      avatar: 'av_leila.png',
    },
    {
      handle: 'hugo_velo',
      displayName: 'Hugo Chevalier',
      email: 'hugo@vox.test',
      country: 'Belgique',
      language: 'fr',
      bio: 'Photographe de paysages & carnets de voyage audio. #Voyage #Nature',
      avatar: 'av_hugo.png',
    },
  ];

  const toDataUrl = (filePath, mime) => `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;

  const users = [];
  for (const d of defs) {
    const existing = vox.getUserByHandle(d.handle, null);
    let u = existing
      ? existing
      : vox.registerUser({
          handle: d.handle,
          displayName: d.displayName,
          email: d.email,
          password: pwd,
          country: d.country,
          language: d.language,
          bio: d.bio,
        }).user;

    u = vox.updateUserProfile(u.id, {
      avatarBase64: toDataUrl(path.join(assetsDir, d.avatar), 'image/png'),
      coverBase64: d.cover ? toDataUrl(path.join(assetsDir, d.cover), 'image/jpeg') : null,
    });
    users.push(u);
  }

  const [camille, tarek, elena, kenji, amina, lucas, sofia, noah, leila, hugo] = users;
  const conn = db.getConnection();
  const hasPostsAlready = conn.prepare('SELECT COUNT(*) AS cnt FROM vox_posts').get().cnt > 0;

  if (!hasPostsAlready) {
    const followPairs = [
      [camille, tarek], [camille, elena], [camille, amina], [camille, kenji],
      [tarek, camille], [tarek, kenji], [tarek, lucas], [tarek, hugo],
      [elena, camille], [elena, sofia], [elena, leila],
      [kenji, tarek], [kenji, noah], [kenji, hugo],
      [amina, camille], [amina, leila], [amina, elena],
      [lucas, camille], [lucas, tarek], [lucas, noah],
      [sofia, elena], [sofia, hugo], [sofia, camille],
      [noah, kenji], [noah, camille], [noah, amina],
      [leila, amina], [leila, camille], [leila, tarek],
      [hugo, camille], [hugo, sofia], [hugo, kenji],
    ];
    for (const [follower, target] of followPairs) {
      try {
        vox.toggleFollow(follower.id, target.id);
      } catch {
        // ignore
      }
    }

    const imgDunes = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'ph_dunes.jpg'), 'photos');
    const imgFjord = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'ph_fjord.jpg'), 'photos');
    const imgOcean = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'ph_ocean.jpg'), 'photos');
    const imgNight = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'ph_night.jpg'), 'photos');

    const pFestival = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'poster_festival.png'), 'posters');
    const pTypo = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'poster_typo.png'), 'posters');
    const pArchi = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'poster_archi.png'), 'posters');

    const audChron = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'aud_chronique.mp3'), 'social-audio');
    const audPoeme = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'aud_poeme.mp3'), 'social-audio');
    const audKyoto = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'aud_kyoto.mp3'), 'social-audio');
    const audAmbient = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'aud_ambient.mp3'), 'social-audio');

    const audCov1 = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'aud_cov_1.png'), 'covers');
    const audCov2 = vox.copyExplicitLocalFileToSocialMedia(path.join(assetsDir, 'aud_cov_2.png'), 'covers');

    const posts = [];
    posts.push(
      vox.createPost(camille.id, {
        kind: 'combined',
        status: 'published',
        visibility: 'public',
        title: 'Nuit des Ondes Libres — Édition de printemps à Lyon',
        body: 'Tellement hâte de vous présenter l’affiche finale réalisée avec @elena_atelier ainsi que l’intro sonore préparée pour notre soirée d’écoute ! #VOX #Podcasts #Événements',
        category: 'Événements & Affiches',
        language: 'fr',
        country: 'France',
        media: {
          poster: { path: pFestival, templateId: 'festival_neon', headline: 'Nuit des Ondes Libres' },
          audio: { path: audChron, title: 'Intro — Nuit des Ondes Libres', category: 'Podcasts', coverPath: audCov1, durationSec: 8 },
        },
      })
    );
    posts.push(
      vox.createPost(tarek.id, {
        kind: 'audio',
        status: 'published',
        visibility: 'public',
        title: 'Horizon Synthétique — Esquisse nocturne #2',
        body: 'Enregistré tard hier soir au studio de Rabat. Dites-moi ce que vous en pensez avec un bon casque @camille_vox @kenji_sound 🎧 #Musique #Synth #Ambient',
        category: 'Musique & Son',
        language: 'fr',
        country: 'Maroc',
        media: {
          audio: { path: audAmbient, title: 'Horizon Synthétique (Session Nocturne)', category: 'Musique & Son', coverTemplateId: 'synth', durationSec: 8 },
        },
      })
    );
    posts.push(
      vox.createPost(elena.id, {
        kind: 'poster',
        status: 'published',
        visibility: 'public',
        title: 'Affiche : Exposition Formes & Typographie',
        body: 'Nouvelle création graphique en couleurs naturelles sans aucun filtre, prête pour l’exposition de Milan. Merci à @sofia_luz pour les retours ! #Design #Posters #Art',
        category: 'Art & Design',
        language: 'fr',
        country: 'Italie',
        media: { poster: { path: pTypo, templateId: 'expo_typo', headline: 'Formes & Typographie' } },
      })
    );
    posts.push(
      vox.createPost(hugo.id, {
        kind: 'multi_photo',
        status: 'published',
        visibility: 'public',
        title: 'Trois lumières du Nord et de l’Atlantique',
        body: 'Retour sur 3 semaines de route et de prises de son en plein air. Mention spéciale à @kenji_sound pour les réglages de micro ! #Voyage #Photographie #Nature',
        category: 'Photographie',
        language: 'fr',
        country: 'Belgique',
        media: {
          images: [
            { id: 'img1', path: imgDunes, aspect: 'landscape', caption: 'Dunes dorées au crépuscule' },
            { id: 'img2', path: imgFjord, aspect: 'landscape', caption: 'Fjord calme à l’aube' },
            { id: 'img3', path: imgOcean, aspect: 'square', caption: 'Horizons bleus d’hiver' },
          ],
        },
      })
    );
    posts.push(
      vox.createPost(amina.id, {
        kind: 'audio',
        status: 'published',
        visibility: 'public',
        title: 'Poème du Vent d’Atlantique — Lecture à voix haute',
        body: 'Un court texte écrit face à l’océan à Dakar. Dédicace à @leila_voix qui partage ce goût des lectures vivantes. #Voix #Poésie #Littérature',
        category: 'Voix & Récits',
        language: 'fr',
        country: 'Sénégal',
        media: {
          audio: { path: audPoeme, title: 'Poème du Vent d’Atlantique', category: 'Voix & Récits', coverTemplateId: 'dawn', durationSec: 8 },
        },
      })
    );
    posts.push(
      vox.createPost(sofia.id, {
        kind: 'photo',
        status: 'published',
        visibility: 'public',
        title: 'Reflets après la pluie à Madrid',
        body: 'Les couleurs brutes de la nuit sans retouche violette ni artifice. #Photographie #Culture #Urbain',
        category: 'Photographie',
        language: 'es',
        country: 'Espagne',
        media: { images: [{ id: 'night1', path: imgNight, aspect: 'square', caption: 'Avenue sous la pluie' }] },
      })
    );
    posts.push(
      vox.createPost(kenji.id, {
        kind: 'audio',
        status: 'published',
        visibility: 'public',
        title: 'Kyoto Dawn — Morning Acoustic Note',
        body: 'Recorded this short spoken reflection before sunrise in Higashiyama. Wishing a calm week to @camille_vox & @tarek_son! #Audio #World #Podcasts',
        category: 'Voix & Récits',
        language: 'en',
        country: 'Japon',
        media: {
          audio: { path: audKyoto, title: 'Kyoto Dawn Acoustic Note', category: 'Voix & Récits', coverPath: audCov2, durationSec: 6 },
        },
      })
    );
    posts.push(
      vox.createPost(lucas.id, {
        kind: 'text',
        status: 'published',
        visibility: 'public',
        title: 'Pourquoi garder ses audios locaux sur son ordinateur reste essentiel en 2026',
        body: 'On me demande souvent pourquoi j’aime autant séparer mes archives privées du fil public. Sur VOX, mes conférences et cours restent sur mon disque tandis que mes résumés partagés vivent sur le réseau.\n\nAllez écouter la session de @tarek_son et le festival de @camille_vox ! #Tech #Apprentissage #Confidentialité #VOX',
        category: 'Apprentissage',
        language: 'fr',
        country: 'Allemagne',
        media: {},
      })
    );
    posts.push(
      vox.createPost(noah.id, {
        kind: 'poster',
        status: 'published',
        visibility: 'public',
        title: 'Cycle Conférences : Lumière & Espace',
        body: 'Invitation ouverte à nos prochaines rencontres documentaires autour du son et de l’architecture urbaine. #Cinéma #Design #Architecture',
        category: 'Événements & Affiches',
        language: 'en',
        country: 'Canada',
        media: { poster: { path: pArchi, templateId: 'archi_cycle', headline: 'Lumière & Espace' } },
      })
    );
    posts.push(
      vox.createPost(leila.id, {
        kind: 'text',
        status: 'published',
        visibility: 'public',
        title: 'Carnet radio du soir à Tunis',
        body: 'Merci @amina_ecrit pour cette magnifique récitation et @elena_atelier pour tes affiches ! Qui prépare une nouvelle chronique audio cette semaine ? #Culture #Radio #Voix',
        category: 'Culture & Idées',
        language: 'ar',
        country: 'Tunisie',
        media: {},
      })
    );
    posts.push(
      vox.createPost(tarek.id, {
        kind: 'text',
        status: 'published',
        visibility: 'public',
        title: null,
        body: 'Incontournable ! Je serai présent pour jouer quelques textures modulaires en direct #VOX #Podcasts',
        category: 'Événements & Affiches',
        repostOfId: posts[0].id,
        language: 'fr',
        country: 'Maroc',
        media: {},
      })
    );

    vox.createPost(camille.id, {
      kind: 'text',
      status: 'draft',
      visibility: 'public',
      title: 'Brouillon : Épisode 12 sur l’histoire du design sonore',
      body: 'Notes préparatoires à compléter avec @lucas_dev #Podcasts #Audio',
      category: 'Podcasts',
      language: 'fr',
      country: 'France',
      media: {},
    });

    const likers = [tarek, elena, kenji, amina, lucas, sofia, noah, leila, hugo, camille];
    for (let i = 0; i < posts.length; i++) {
      const p = posts[i];
      const howMany = Math.max(2, 9 - i);
      for (let j = 0; j < howMany && j < likers.length; j++) {
        try {
          vox.togglePostLike(p.id, likers[(i + j) % likers.length].id);
        } catch {
          // ignore
        }
      }
    }

    const c1 = vox.addComment(posts[0].id, elena.id, 'Tellement fière de cette collaboration @camille_vox ! Vivement le 24 mai ✨ #VOX');
    vox.addComment(posts[0].id, camille.id, 'Merci @elena_atelier, ton travail graphique donne toute l’âme au festival !', c1.id);
    vox.addComment(posts[0].id, lucas.id, 'Présent depuis Berlin, je partage le lien à notre communauté #Podcasts');

    const c2 = vox.addComment(posts[1].id, kenji.id, 'The analog warmth on this texture is super calming @tarek_son!');
    vox.addComment(posts[1].id, tarek.id, 'Thank you @kenji_sound! Inspired by your Kyoto morning recordings.', c2.id);

    vox.addComment(posts[3].id, sofia.id, 'La lumière sur la troisième photo est incroyable @hugo_velo !');
    vox.addComment(posts[4].id, leila.id, 'Quelle douceur dans la voix @amina_ecrit ❤️');

    const col = vox.createCollection(camille.id, 'Inspirations VOX');
    vox.toggleSavePost(camille.id, posts[1].id, col.id);
    vox.toggleSavePost(camille.id, posts[2].id, col.id);
    vox.toggleSavePost(camille.id, posts[4].id, col.id);

    const conv1 = vox.getOrCreateDirectConversation(camille.id, elena.id);
    vox.sendMessage(conv1.id, elena.id, {
      body: 'Coucou Camille ! L’affiche du festival est prête sur le fil, dis-moi si tu veux une variante 😉',
      attachmentType: 'post',
      sharedPostId: posts[0].id,
    });
    vox.sendMessage(conv1.id, camille.id, {
      body: 'Elle est sublime Elena, merci infiniment ! On garde exactement ces couleurs.',
    });

    const conv2 = vox.getOrCreateDirectConversation(camille.id, tarek.id);
    vox.sendMessage(conv2.id, tarek.id, {
      body: 'Salut Camille, j’ai aussi envoyé mon nouvel essai synthé pour l’ouverture sonore.',
      attachmentType: 'post',
      sharedPostId: posts[1].id,
    });
  }

  const usersCount = vox.getRegisteredUsersCount();
  const postsCount = conn.prepare("SELECT COUNT(*) AS cnt FROM vox_posts WHERE status = 'published'").get().cnt;
  const draftsCount = conn.prepare("SELECT COUNT(*) AS cnt FROM vox_posts WHERE status = 'draft'").get().cnt;
  db.close();
  console.log(JSON.stringify({ usersCount, postsCount, draftsCount }));
} finally {
  fs.rmSync(assetsDir, { recursive: true, force: true });
}

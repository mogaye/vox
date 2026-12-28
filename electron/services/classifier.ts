import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import type {
  AcousticProfile,
  AudioCategory,
  AudioSubcategory,
  ClassificationSource,
} from '../../src/types/audio.js';
import type { ExtractedMetadata } from './metadata.js';

const execFileAsync = promisify(execFile);

/**
 * Calcule une signature acoustique réelle à partir du signal audio décodé par FFmpeg :
 * - Ratio de silence / micro-pauses (fort discriminant parole vs musique continue)
 * - Ratio de bande vocale (300 - 3400 Hz) vs énergie basse (< 180 Hz)
 * - Largeur stéréo (différence L-R)
 * - Variance du taux de passage par zéro (ZCR)
 */
export async function analyzeAcousticProfile(
  filePath: string,
  durationSec: number | null
): Promise<AcousticProfile | null> {
  try {
    // Analyser jusqu'à 30 secondes à partir du début (ou après 5s si le fichier dure > 40s)
    const startOffset = durationSec && durationSec > 45 ? '5' : '0';
    const sampleDuration = '28';
    const sampleRate = 16000;

    // Extraction PCM stéréo f32le 16kHz pour analyser à la fois spectre et largeur stéréo
    const { stdout } = await execFileAsync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-ss',
        startOffset,
        '-t',
        sampleDuration,
        '-i',
        filePath,
        '-vn',
        '-ac',
        '2',
        '-ar',
        String(sampleRate),
        '-f',
        'f32le',
        'pipe:1',
      ],
      {
        encoding: 'buffer',
        maxBuffer: 16 * 1024 * 1024,
        timeout: 12000,
        windowsHide: true,
      }
    );

    const buf = stdout as unknown as Buffer;
    const totalFloats = Math.floor(buf.length / 4);
    const totalFrames = Math.floor(totalFloats / 2);
    if (totalFrames < sampleRate * 0.4) {
      return null;
    }

    const mono = new Float32Array(totalFrames);
    let stereoDiffSum = 0;
    let stereoAbsSum = 0;
    let peak = 0;
    let sumSq = 0;

    for (let i = 0; i < totalFrames; i++) {
      const l = buf.readFloatLE(i * 8);
      const r = buf.readFloatLE(i * 8 + 4);
      const m = (l + r) * 0.5;
      mono[i] = m;
      const absM = Math.abs(m);
      if (absM > peak) peak = absM;
      sumSq += m * m;
      stereoDiffSum += Math.abs(l - r);
      stereoAbsSum += Math.abs(l) + Math.abs(r);
    }

    const rms = Math.sqrt(sumSq / totalFrames);
    const rmsDb = rms > 1e-7 ? 20 * Math.log10(rms) : -90;
    const peakDb = peak > 1e-7 ? 20 * Math.log10(peak) : -90;
    const stereoWidth = stereoAbsSum > 1e-6 ? Math.min(1, stereoDiffSum / stereoAbsSum) : 0;

    // Analyse par fenêtres de 20 ms (320 échantillons à 16kHz)
    const winSize = 320;
    const numWins = Math.floor(totalFrames / winSize);
    let silentWins = 0;
    const zcrList: number[] = [];

    // Filtre passe-bande simple par différences (approximation très rapide de la bande vocale vs basses)
    let lpState = 0;
    let hpState = 0;
    let prevX = 0;
    const alphaLow = 0.068; // ~180 Hz à 16 kHz
    const alphaVoiceHp = 0.11; // ~300 Hz
    let bassEnergy = 0;
    let voiceEnergy = 0;
    let totalEnergy = 0;

    for (let w = 0; w < numWins; w++) {
      const base = w * winSize;
      let wSq = 0;
      let zc = 0;
      let prevSign = mono[base] >= 0;

      for (let j = 0; j < winSize; j++) {
        const x = mono[base + j];
        wSq += x * x;
        const sign = x >= 0;
        if (sign !== prevSign) {
          zc++;
          prevSign = sign;
        }

        // Séparation fréquentielle IIR rapide
        lpState = lpState + alphaLow * (x - lpState);
        hpState = (1 - alphaVoiceHp) * (hpState + x - prevX);
        prevX = x;
        const bandPass = hpState - (hpState - lpState) * 0.12;
        bassEnergy += lpState * lpState;
        voiceEnergy += bandPass * bandPass;
        totalEnergy += x * x;
      }

      const wRms = Math.sqrt(wSq / winSize);
      const wDb = wRms > 1e-7 ? 20 * Math.log10(wRms) : -90;
      if (wDb < Math.max(-44, rmsDb - 16)) {
        silentWins++;
      }
      zcrList.push(zc / winSize);
    }

    const silenceRatio = numWins > 0 ? silentWins / numWins : 0;
    const zcrMean = zcrList.reduce((a, b) => a + b, 0) / Math.max(1, zcrList.length);
    const zcrVar =
      zcrList.reduce((acc, v) => acc + (v - zcrMean) * (v - zcrMean), 0) / Math.max(1, zcrList.length);
    const zcrStd = Math.sqrt(zcrVar);

    const bassRatio = totalEnergy > 1e-9 ? Math.min(1, bassEnergy / totalEnergy) : 0;
    const voiceBandRatio = totalEnergy > 1e-9 ? Math.min(1, voiceEnergy / totalEnergy) : 0;

    // Estimation approximative du centroïde spectral via ZCR
    const spectralCentroidHz = Math.round(zcrMean * (sampleRate * 0.5));

    // Score parole vs musique basé sur les descripteurs réels
    let speechScore = 0.35;
    let musicScore = 0.35;

    // Pauses régulières : typique de la parole
    if (silenceRatio >= 0.11 && silenceRatio <= 0.62) speechScore += 0.25;
    else if (silenceRatio < 0.05) musicScore += 0.22;

    // Stéréo très étroite / mono : typique des voix / podcasts / cours
    if (stereoWidth < 0.06) speechScore += 0.16;
    else if (stereoWidth > 0.18) musicScore += 0.24;

    // Basses soutenues : typique de la musique
    if (bassRatio > 0.24) musicScore += 0.22;
    else if (bassRatio < 0.12) speechScore += 0.14;

    // Forte variance ZCR (alternance voyelles / consonnes)
    if (zcrStd > 0.045) speechScore += 0.12;
    else if (zcrStd < 0.025) musicScore += 0.08;

    // Bande vocale dominante
    if (voiceBandRatio > 0.58) speechScore += 0.12;

    speechScore = Math.max(0, Math.min(1, Number(speechScore.toFixed(3))));
    musicScore = Math.max(0, Math.min(1, Number(musicScore.toFixed(3))));

    return {
      speechScore,
      musicScore,
      silenceRatio: Number(silenceRatio.toFixed(3)),
      rmsDb: Number(rmsDb.toFixed(1)),
      peakDb: Number(peakDb.toFixed(1)),
      spectralCentroidHz,
      zeroCrossingRate: Number(zcrMean.toFixed(4)),
      stereoWidth: Number(stereoWidth.toFixed(3)),
      voiceBandRatio: Number(voiceBandRatio.toFixed(3)),
      bassRatio: Number(bassRatio.toFixed(3)),
      analyzedSec: Number((totalFrames / sampleRate).toFixed(1)),
    };
  } catch {
    return null;
  }
}

export interface ClassificationDecision {
  category: AudioCategory;
  subcategory: AudioSubcategory;
  confidence: number;
  source: ClassificationSource;
  reason: string;
}

const REGEX_RULES: {
  pattern: RegExp;
  category: AudioCategory;
  subcategory: AudioSubcategory;
  weight: number;
  label: string;
}[] = [
  // Notifications & SFX
  { pattern: /\b(notif|notification|alert|alerte|ding|chime|ping|ringtone|sonnerie|beep)\b/i, category: 'sfx', subcategory: 'notification', weight: 0.72, label: 'Indice de son de notification' },
  { pattern: /\b(sfx|sound[_ -]?effect|effet[_ -]?sonore|bruitage|foley|whoosh|explosion|impact|click)\b/i, category: 'sfx', subcategory: 'sound_effect', weight: 0.74, label: 'Indice d’effet sonore / bruitage' },
  { pattern: /\b(ambiance|ambient|rain|pluie|ocean|forest|forêt|wind|vent|white[_ -]?noise|bruit blanc|nature)\b/i, category: 'sfx', subcategory: 'ambience', weight: 0.65, label: 'Indice d’ambiance sonore' },

  // Enregistrements vocaux
  { pattern: /\b(ptt[-_ ]?\d*|whatsapp|voice[_ -]?note|note[_ -]?vocale|memo[_ -]?vocal|m[eé]mo|dict[eé]e|dictation)\b/i, category: 'voice', subcategory: 'voice_note', weight: 0.78, label: 'Indice de note / mémo vocal' },
  { pattern: /\b(message[_ -]?vocal|voicemail|messagerie|vocal[-_ ]?\d+)\b/i, category: 'voice', subcategory: 'voice_message', weight: 0.74, label: 'Indice de message vocal' },
  { pattern: /\b(conversation|appel|call[_ -]?rec|entretien|t[eé]moignage|testimony)\b/i, category: 'voice', subcategory: 'conversation', weight: 0.68, label: 'Indice de conversation ou témoignage' },
  { pattern: /\b(enregistrement|recording|rec[-_ ]?\d{4}|audio[-_ ]?\d{4})\b/i, category: 'voice', subcategory: 'personal_recording', weight: 0.56, label: 'Indice d’enregistrement personnel' },

  // Podcasts & émissions
  { pattern: /\b(podcast|pod|episode|ep\s?\d+|s\d+e\d+)\b/i, category: 'podcast', subcategory: 'podcast', weight: 0.8, label: 'Indice de podcast / épisode' },
  { pattern: /\b(radio|[eé]mission|chronique|france[_ -]?inter|france[_ -]?culture|rtl|europe1)\b/i, category: 'podcast', subcategory: 'radio', weight: 0.72, label: 'Indice d’émission radio / chronique' },
  { pattern: /\b(interview|d[eé]bat|table[_ -]?ronde|discussion)\b/i, category: 'podcast', subcategory: 'interview', weight: 0.7, label: 'Indice d’interview ou débat' },

  // Apprentissage & formation
  { pattern: /\b(cours|amphi|lecture\s?\d+|td\s?\d+|cm\s?\d+|chapitre\s?cours)\b/i, category: 'learning', subcategory: 'course', weight: 0.76, label: 'Indice de cours audio' },
  { pattern: /\b(conf[eé]rence|keynote|colloque|s[eé]minaire|talk|tedx)\b/i, category: 'learning', subcategory: 'conference', weight: 0.76, label: 'Indice de conférence' },
  { pattern: /\b(formation|tutoriel|tutorial|le[cç]on|lesson|webinaire|training|module)\b/i, category: 'learning', subcategory: 'training', weight: 0.74, label: 'Indice de formation ou tutoriel' },

  // Livres & récitations
  { pattern: /\b(audiobook|livre[_ -]?audio|audible|chapitre|chapter|roman|tome)\b/i, category: 'books', subcategory: 'audiobook', weight: 0.78, label: 'Indice de livre audio' },
  { pattern: /\b(r[eé]citation|recitation|coran|quran|sourate|surah|po[eé]sie|po[eè]me|hadith|lecture)\b/i, category: 'books', subcategory: 'recitation', weight: 0.76, label: 'Indice de récitation ou lecture' },

  // Musiques (seulement via vrais mots-clés de genre/musique, JAMAIS via l'extension .mp3 !)
  { pattern: /\b(classical|classique|symphonie|sonate|concerto|mozart|beethoven|bach|chopin|piano)\b/i, category: 'music', subcategory: 'classical', weight: 0.78, label: 'Indice de musique classique' },
  { pattern: /\b(electronic|[eé]lectro|techno|house|trance|edm|synthwave|dubstep|ambient[_ -]?music|dnb)\b/i, category: 'music', subcategory: 'electronic', weight: 0.76, label: 'Indice de musique électronique' },
  { pattern: /\b(instrumental|beat|prod\.|lofi|lo-fi|karaoke|acoustic|guitare|orchestral)\b/i, category: 'music', subcategory: 'instrumental', weight: 0.72, label: 'Indice de musique instrumentale' },
  { pattern: /\b(gospel|cantique|hymne|nasheed|chant[_ -]?religieux|louange|worship)\b/i, category: 'music', subcategory: 'religious', weight: 0.72, label: 'Indice de musique religieuse' },
  { pattern: /\b(traditionnel|folk|celtique|andalou|ra[iï]|gnawa|flamenco|chanson)\b/i, category: 'music', subcategory: 'traditional', weight: 0.7, label: 'Indice de musique traditionnelle' },
  { pattern: /\b(rock|pop|rap|hip[_ -]?hop|jazz|blues|soul|metal|r&b|reggae|album|feat\.|remix|track\s?\d+)\b/i, category: 'music', subcategory: 'vocal', weight: 0.74, label: 'Indice de morceau musical' },
];

/**
 * Classifie un fichier audio à partir de multiples signaux :
 * métadonnées réelles, dossier/nom, durée, caractéristiques techniques et analyse acoustique.
 * Ne classe JAMAIS un fichier en musique simplement parce qu'il est en .mp3.
 */
export function classifyAudioTrack(params: {
  filePath: string;
  fileName: string;
  folderPath: string;
  metadata: ExtractedMetadata;
  acoustic: AcousticProfile | null;
}): ClassificationDecision {
  const { fileName, folderPath, metadata, acoustic } = params;
  const reasons: string[] = [];

  const searchableText = [
    fileName.replace(/\.[^.]+$/, ''),
    path.basename(folderPath),
    metadata.tagTitle ?? '',
    metadata.tagArtist ?? '',
    metadata.tagAlbum ?? '',
    metadata.tagGenre ?? '',
    metadata.tagComment ?? '',
  ]
    .join(' ')
    .replace(/[_.\-/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Score par catégorie
  const scores: Record<AudioCategory, { score: number; sub: AudioSubcategory; source: ClassificationSource }> = {
    music: { score: 0, sub: 'other_music', source: 'heuristic' },
    voice: { score: 0, sub: 'personal_recording', source: 'heuristic' },
    podcast: { score: 0, sub: 'podcast', source: 'heuristic' },
    learning: { score: 0, sub: 'course', source: 'heuristic' },
    books: { score: 0, sub: 'audiobook', source: 'heuristic' },
    sfx: { score: 0, sub: 'sound_effect', source: 'heuristic' },
    unclassified: { score: 0.25, sub: 'to_identify', source: 'heuristic' },
  };

  // 1. Tag podcast explicite dans le conteneur
  if (metadata.isPodcastTag || (metadata.tagGenre && /podcast/i.test(metadata.tagGenre))) {
    scores.podcast.score += 0.75;
    scores.podcast.sub = 'podcast';
    scores.podcast.source = 'metadata';
    reasons.push('Métadonnée podcast détectée');
  }

  // 2. Règles sur les métadonnées (Genre / Album / Artiste)
  if (metadata.tagGenre) {
    const g = metadata.tagGenre.toLowerCase();
    if (/audiobook|spoken|book/i.test(g)) {
      scores.books.score += 0.7;
      scores.books.sub = 'audiobook';
      scores.books.source = 'metadata';
      reasons.push(`Genre métadonnée « ${metadata.tagGenre} »`);
    } else if (/speech|voice|lecture|talk/i.test(g)) {
      scores.learning.score += 0.45;
      scores.voice.score += 0.4;
      reasons.push(`Genre parlé « ${metadata.tagGenre} »`);
    } else if (/soundtrack|sfx|effect/i.test(g)) {
      scores.sfx.score += 0.55;
      scores.sfx.source = 'metadata';
    } else if (g.length > 1) {
      scores.music.score += 0.55;
      scores.music.source = 'metadata';
      if (/classi/i.test(g)) scores.music.sub = 'classical';
      else if (/electro|techno|house|dance/i.test(g)) scores.music.sub = 'electronic';
      else if (/instrumental/i.test(g)) scores.music.sub = 'instrumental';
      else if (/gospel|relig|christian|islamic/i.test(g)) scores.music.sub = 'religious';
      else if (/folk|trad|world/i.test(g)) scores.music.sub = 'traditional';
      else scores.music.sub = 'vocal';
      reasons.push(`Genre musical dans les tags (« ${metadata.tagGenre} »)`);
    }
  }

  // Si Artiste + Album + Durée musicale typique (1m30 - 9m) sont présents
  if (metadata.tagArtist && metadata.tagAlbum && metadata.durationSec && metadata.durationSec >= 75 && metadata.durationSec <= 600) {
    scores.music.score += 0.25;
    if (scores.music.source === 'heuristic') scores.music.source = 'metadata';
    reasons.push('Tags artiste + album + durée musicale standard');
  }

  // 3. Indices lexicaux (nom du fichier, dossier, titre, commentaire)
  for (const rule of REGEX_RULES) {
    if (rule.pattern.test(searchableText)) {
      if (rule.weight > scores[rule.category].score) {
        scores[rule.category].sub = rule.subcategory;
      }
      scores[rule.category].score += rule.weight * 0.65;
      reasons.push(rule.label);
    }
  }

  // 4. Durée & caractéristiques techniques
  const dur = metadata.durationSec;
  if (dur !== null) {
    if (dur < 8) {
      scores.sfx.score += 0.45;
      if (dur < 3) scores.sfx.sub = 'notification';
      reasons.push(`Durée très courte (${dur.toFixed(1)} s)`);
    } else if (dur < 20 && !metadata.hasMetadata) {
      scores.sfx.score += 0.28;
      scores.voice.score += 0.22;
    } else if (dur >= 1200 && dur <= 7200) {
      // 20 min à 2 h : souvent podcast, conférence, cours ou livre audio
      scores.podcast.score += 0.16;
      scores.learning.score += 0.16;
      scores.books.score += 0.14;
    } else if (dur > 7200) {
      scores.books.score += 0.25;
      scores.learning.score += 0.18;
      reasons.push(`Durée longue (${Math.round(dur / 60)} min)`);
    }
  }

  // Fréquence d'échantillonnage voix (8kHz/16kHz/22.05kHz mono) typique de dictaphones / WhatsApp / AMR / OPUS vocal
  if (metadata.channels === 1 && metadata.sampleRate && metadata.sampleRate <= 24000) {
    scores.voice.score += 0.22;
    reasons.push(`Audio mono ${Math.round(metadata.sampleRate / 1000)} kHz typique de capture vocale`);
  }

  // 5. Analyse acoustique réelle (le signal sonore)
  if (acoustic) {
    if (acoustic.speechScore > acoustic.musicScore + 0.15) {
      const boost = Math.min(0.45, (acoustic.speechScore - acoustic.musicScore) * 0.9);
      // Répartir selon la durée si aucun tag spécifique
      if (dur !== null && dur >= 900) {
        scores.podcast.score += boost * 0.7;
        scores.learning.score += boost * 0.65;
        scores.books.score += boost * 0.55;
      } else if (dur !== null && dur < 600) {
        scores.voice.score += boost * 0.85;
      } else {
        scores.voice.score += boost * 0.55;
        scores.podcast.score += boost * 0.45;
      }
      if (scores.voice.source === 'heuristic') scores.voice.source = 'acoustic_ai';
      if (scores.podcast.source === 'heuristic') scores.podcast.source = 'acoustic_ai';
      reasons.push(
        `Analyse acoustique vocale (pauses ${(acoustic.silenceRatio * 100).toFixed(0)}%, bande vocale ${(acoustic.voiceBandRatio * 100).toFixed(0)}%)`
      );
    } else if (acoustic.musicScore > acoustic.speechScore + 0.14) {
      const boost = Math.min(0.48, (acoustic.musicScore - acoustic.speechScore) * 0.95);
      scores.music.score += boost;
      if (scores.music.source === 'heuristic') scores.music.source = 'acoustic_ai';
      reasons.push(
        `Analyse acoustique musicale (largeur stéréo ${(acoustic.stereoWidth * 100).toFixed(0)}%, basses ${(acoustic.bassRatio * 100).toFixed(0)}%)`
      );
    } else if (acoustic.silenceRatio > 0.75 && dur !== null && dur < 30) {
      scores.sfx.score += 0.3;
      reasons.push('Signal bref / intermittent');
    }
  }

  // Choix du meilleur candidat
  const candidates: AudioCategory[] = ['music', 'voice', 'podcast', 'learning', 'books', 'sfx'];
  let bestCat: AudioCategory = 'unclassified';
  let bestScore = 0;

  for (const cat of candidates) {
    if (scores[cat].score > bestScore) {
      bestScore = scores[cat].score;
      bestCat = cat;
    }
  }

  // Normaliser la confiance entre 0 et 0.98
  const confidence = Math.min(0.98, Math.max(0.15, Number(bestScore.toFixed(2))));

  // Si confiance insuffisante (< 0.50), placer explicitement dans « À identifier »
  if (confidence < 0.50) {
    return {
      category: 'unclassified',
      subcategory: 'to_identify',
      confidence,
      source: acoustic ? 'acoustic_ai' : 'heuristic',
      reason:
        reasons.length > 0
          ? `Confiance insuffisante (${Math.round(confidence * 100)}%) — indices partiels : ${reasons.slice(0, 2).join(' ; ')}`
          : `Aucune métadonnée ni indice clair (${Math.round(confidence * 100)}%) → À identifier`,
    };
  }

  return {
    category: bestCat,
    subcategory: scores[bestCat].sub,
    confidence,
    source: scores[bestCat].source,
    reason: reasons.slice(0, 3).join(' · ') || 'Classification estimée par analyse locale',
  };
}

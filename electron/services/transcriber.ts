import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { TranscriptSegment } from '../../src/types/audio.js';
import { LibraryDatabase } from './database.js';
import { analyzeAcousticProfile } from './classifier.js';
import { isPathWithinAuthorizedFolders } from './permissions.js';

const execFileAsync = promisify(execFile);

export interface TranscriptionProgressEvent {
  trackId: string;
  stage: 'preparing' | 'downloading_model' | 'transcribing' | 'done' | 'error' | 'no_speech';
  progress: number;
  message: string;
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

function pad3(n: number): string {
  return String(Math.floor(n)).padStart(3, '0');
}

export function formatSrtTime(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000) % 1000;
  return `${pad2(h)}:${pad2(m)}:${pad2(rem)},${pad3(ms)}`;
}

export function formatVttTime(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000) % 1000;
  return `${pad2(h)}:${pad2(m)}:${pad2(rem)}.${pad3(ms)}`;
}

export function exportTranscriptAsTxt(segments: TranscriptSegment[]): string {
  return segments
    .map((seg) => {
      const m = Math.floor(seg.startSec / 60);
      const s = Math.floor(seg.startSec % 60);
      return `[${pad2(m)}:${pad2(s)}] ${seg.text.trim()}`;
    })
    .join('\n');
}

export function exportTranscriptAsSrt(segments: TranscriptSegment[]): string {
  return segments
    .map(
      (seg, idx) =>
        `${idx + 1}\n${formatSrtTime(seg.startSec)} --> ${formatSrtTime(seg.endSec)}\n${seg.text.trim()}`
    )
    .join('\n\n');
}

export function exportTranscriptAsVtt(segments: TranscriptSegment[]): string {
  const body = segments
    .map((seg) => `${formatVttTime(seg.startSec)} --> ${formatVttTime(seg.endSec)}\n${seg.text.trim()}`)
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

/**
 * Heuristique légère de détection de langue sur un segment texte
 * pour identifier les changements de langue dans un fichier multilingue.
 */
export function detectSegmentLanguage(text: string, fallbackLang: string | null): string | null {
  const trimmed = text.trim();
  if (!trimmed) return fallbackLang;

  // Script arabe
  if (/[\u0600-\u06FF]/.test(trimmed)) return 'ar';
  // Script cyrillique
  if (/[\u0400-\u04FF]/.test(trimmed)) return 'ru';
  // Caractères CJK
  if (/[\u4E00-\u9FFF]/.test(trimmed)) return 'zh';

  // Caractères latins : marqueurs français vs anglais vs espagnol vs allemand
  const frMarkers = (trimmed.match(/\b(le|la|les|des|est|sont|avec|pour|dans|que|qui|pas|nous|vous|c'est|être|avoir|très|donc|mais)\b|[éèêàùçîïô]/gi) ?? []).length;
  const enMarkers = (trimmed.match(/\b(the|and|is|are|with|for|that|this|you|we|have|not|but|from|they|what|about)\b/gi) ?? []).length;
  const esMarkers = (trimmed.match(/\b(el|la|los|las|que|con|para|por|una|como|pero|muy|está|son)\b|[ñáíóú¿¡]/gi) ?? []).length;
  const deMarkers = (trimmed.match(/\b(der|die|das|und|ist|nicht|mit|für|ein|eine|ich|wir|sie)\b|[äöüß]/gi) ?? []).length;

  const best = [
    { lang: 'fr', score: frMarkers },
    { lang: 'en', score: enMarkers },
    { lang: 'es', score: esMarkers },
    { lang: 'de', score: deMarkers },
  ].sort((a, b) => b.score - a.score)[0];

  if (best.score >= 2) return best.lang;
  return fallbackLang;
}

function isHallucinationOrMusicTag(text: string): boolean {
  const cleaned = text.trim().toLowerCase();
  if (!cleaned) return true;
  if (/^[\[\(].*(music|musique|applause|applaudissements|silence|noise|bruit).*[\]\)]$/i.test(cleaned)) {
    return true;
  }
  if (/^(sous-titres|amara\.org|merci d'avoir regardé|thank you for watching)\.?$/i.test(cleaned)) {
    return true;
  }
  return false;
}

async function decodeToFloat32Mono16k(filePath: string): Promise<Float32Array> {
  const { stdout } = await execFileAsync(
    'ffmpeg',
    ['-v', 'error', '-i', filePath, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'],
    {
      encoding: 'buffer',
      maxBuffer: 256 * 1024 * 1024, // jusqu'à ~2h d'audio 16kHz f32le mono (~460Mo, ou 1h30)
      timeout: 180000,
      windowsHide: true,
    }
  );
  const buf = stdout as unknown as Buffer;
  const floatCount = Math.floor(buf.length / 4);
  const out = new Float32Array(floatCount);
  for (let i = 0; i < floatCount; i++) {
    out[i] = buf.readFloatLE(i * 4);
  }
  return out;
}

export class TranscriptionService {
  private cachedPipeline: unknown = null;
  private cachedModelId: string | null = null;
  private cachedTransformers: typeof import('@huggingface/transformers') | null = null;
  private downloading = false;

  constructor(
    private db: LibraryDatabase,
    private modelsCacheDir: string
  ) {
    if (!fs.existsSync(modelsCacheDir)) {
      fs.mkdirSync(modelsCacheDir, { recursive: true });
    }
  }

  private async detectWhisperChunkLanguage(
    pipe: Record<string, unknown>,
    pcm30s: Float32Array
  ): Promise<string | null> {
    try {
      const transformers =
        this.cachedTransformers ?? (await import('@huggingface/transformers'));
      const processor = pipe.processor as (audio: Float32Array) => Promise<{ input_features: unknown }>;
      const model = pipe.model as ((inputs: Record<string, unknown>) => Promise<{
        logits: { data: Float32Array };
      }>) & {
        generation_config?: {
          decoder_start_token_id?: number;
          lang_to_id?: Record<string, number>;
        };
      };

      const genCfg = model?.generation_config;
      if (!processor || !model || !genCfg?.lang_to_id || genCfg.decoder_start_token_id == null) {
        return null;
      }

      const inputs = await processor(pcm30s.subarray(0, Math.min(pcm30s.length, 16000 * 30)));
      const decIds = new transformers.Tensor(
        'int64',
        BigInt64Array.from([BigInt(genCfg.decoder_start_token_id)]),
        [1, 1]
      );
      const out = await model({
        input_features: inputs.input_features,
        decoder_input_ids: decIds,
      });
      const logits = out.logits.data;
      let bestLang: string | null = null;
      let bestScore = -Infinity;
      for (const [tok, id] of Object.entries(genCfg.lang_to_id)) {
        const val = logits[id];
        if (val > bestScore) {
          bestScore = val;
          bestLang = tok.replace(/^<\|/, '').replace(/\|>$/, '');
        }
      }
      return bestLang;
    } catch {
      return null;
    }
  }

  isModelDownloaded(modelId: string): boolean {
    const safeDir = modelId.replace('/', '--');
    const candidate1 = path.join(this.modelsCacheDir, modelId);
    const candidate2 = path.join(this.modelsCacheDir, safeDir);
    const checkDir = (dir: string): boolean => {
      if (!fs.existsSync(dir)) return false;
      const files = fs.readdirSync(dir, { recursive: true }) as string[];
      return files.some((f) => String(f).endsWith('.onnx'));
    };
    return checkDir(candidate1) || checkDir(candidate2);
  }

  getModelsDirSizeBytes(): number {
    if (!fs.existsSync(this.modelsCacheDir)) return 0;
    let total = 0;
    const walk = (d: string) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, entry.name);
        if (entry.isDirectory()) walk(p);
        else total += fs.statSync(p).size;
      }
    };
    walk(this.modelsCacheDir);
    return total;
  }

  private async getWhisperPipeline(
    modelId: string,
    onProgress?: (pct: number, msg: string) => void
  ): Promise<(audio: Float32Array, opts: Record<string, unknown>) => Promise<unknown>> {
    if (this.cachedPipeline && this.cachedModelId === modelId) {
      return this.cachedPipeline as (audio: Float32Array, opts: Record<string, unknown>) => Promise<unknown>;
    }

    this.downloading = true;
    try {
      const transformers = await import('@huggingface/transformers');
      this.cachedTransformers = transformers;
      transformers.env.cacheDir = this.modelsCacheDir;
      transformers.env.allowLocalModels = true;

      const pipe = await transformers.pipeline('automatic-speech-recognition', modelId, {
        dtype: 'q8',
        device: 'cpu',
        progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
          if (onProgress && typeof info.progress === 'number') {
            onProgress(Math.round(info.progress), `Chargement du modèle local (${info.file ?? ''})`);
          }
        },
      });

      this.cachedPipeline = pipe;
      this.cachedModelId = modelId;
      return pipe as unknown as (audio: Float32Array, opts: Record<string, unknown>) => Promise<unknown>;
    } finally {
      this.downloading = false;
    }
  }

  async ensureModelReady(
    modelId: string,
    onProgress?: (pct: number, msg: string) => void
  ): Promise<void> {
    await this.getWhisperPipeline(modelId, onProgress);
  }

  async transcribeTrack(
    trackId: string,
    options: {
      language?: string;
      force?: boolean;
      useExternal?: boolean;
      onProgress?: (ev: TranscriptionProgressEvent) => void;
    } = {}
  ): Promise<{
    status: 'done' | 'no_speech' | 'error';
    segments: TranscriptSegment[];
    language: string | null;
    message: string;
  }> {
    const track = this.db.getTrackById(trackId);
    if (!track || !fs.existsSync(track.path)) {
      return { status: 'error', segments: [], language: null, message: 'Fichier introuvable sur le disque.' };
    }

    const authorized = this.db.listAuthorizedFolders().filter((f) => f.enabled).map((f) => f.path);
    if (!isPathWithinAuthorizedFolders(track.path, authorized)) {
      return { status: 'error', segments: [], language: null, message: 'Accès non autorisé au dossier.' };
    }

    const emit = (stage: TranscriptionProgressEvent['stage'], progress: number, message: string) => {
      options.onProgress?.({ trackId, stage, progress, message });
    };

    this.db.setTrackTranscriptState(trackId, 'processing', null, null, null);
    emit('preparing', 5, 'Vérification du signal vocal local...');

    // Garde anti-faux-sous-titres pour les musiques instrumentales ou sons sans paroles
    if (!options.force) {
      let acoustic = track.acousticProfile;
      if (!acoustic) {
        acoustic = await analyzeAcousticProfile(track.path, track.durationSec);
      }
      const looksLikePureMusic =
        (track.category === 'music' && track.subcategory === 'instrumental') ||
        track.category === 'sfx' ||
        (track.durationSec !== null && track.durationSec < 1.5 && track.category !== 'voice') ||
        (acoustic &&
          acoustic.musicScore > acoustic.speechScore + 0.18 &&
          acoustic.silenceRatio < 0.05 &&
          (track.category === 'music' || track.category === 'unclassified'));

      if (looksLikePureMusic) {
        const msg =
          'Aucune parole intelligible détectée (musique instrumentale ou effet sonore). Aucun faux sous-titre généré.';
        this.db.setTrackTranscriptState(trackId, 'no_speech', null, msg, null);
        emit('no_speech', 100, msg);
        return { status: 'no_speech', segments: [], language: null, message: msg };
      }
    }

    const settings = this.db.getSettings();
    const chosenLang = options.language ?? settings.defaultTranscriptionLanguage ?? 'auto';

    // Option externe facultative uniquement si explicitement activée par l'utilisateur
    if (options.useExternal && settings.externalTranscriptionEnabled && settings.externalApiKey) {
      try {
        emit('transcribing', 30, 'Envoi sécurisé vers le service externe configuré...');
        const formData = new FormData();
        const fileBlob = new Blob([fs.readFileSync(track.path)]);
        formData.append('file', fileBlob, track.fileName);
        formData.append('model', settings.externalApiModel || 'whisper-1');
        formData.append('response_format', 'verbose_json');
        if (chosenLang && chosenLang !== 'auto') {
          formData.append('language', chosenLang);
        }

        const resp = await fetch(settings.externalApiEndpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${settings.externalApiKey}` },
          body: formData,
        });
        if (!resp.ok) {
          throw new Error(`Service externe HTTP ${resp.status}`);
        }
        const json = (await resp.json()) as {
          language?: string;
          text?: string;
          segments?: { start: number; end: number; text: string }[];
        };
        const baseLang = json.language ?? (chosenLang !== 'auto' ? chosenLang : null);
        const rawSegs =
          json.segments && json.segments.length > 0
            ? json.segments
            : [{ start: 0, end: track.durationSec ?? 10, text: json.text ?? '' }];
        const cleanSegs = rawSegs
          .filter((s) => !isHallucinationOrMusicTag(s.text))
          .map((s, idx) => ({
            idx,
            startSec: Number(s.start.toFixed(2)),
            endSec: Number(Math.max(s.start + 0.5, s.end).toFixed(2)),
            text: s.text.trim(),
            language: detectSegmentLanguage(s.text, baseLang),
            edited: false,
          }));
        if (cleanSegs.length === 0) {
          const msg = 'Aucune parole exploitable détectée dans ce fichier.';
          this.db.setTrackTranscriptState(trackId, 'no_speech', baseLang, msg, null);
          emit('no_speech', 100, msg);
          return { status: 'no_speech', segments: [], language: baseLang, message: msg };
        }
        const saved = this.db.replaceTranscriptSegments(trackId, cleanSegs);
        emit('done', 100, 'Transcription terminée.');
        return { status: 'done', segments: saved, language: baseLang, message: 'Transcription terminée.' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erreur du service externe';
        this.db.setTrackTranscriptState(trackId, 'error', null, msg, null);
        emit('error', 0, msg);
        return { status: 'error', segments: [], language: null, message: msg };
      }
    }

    // Moteur local 100% privé (Whisper ONNX via @huggingface/transformers)
    try {
      emit('downloading_model', 15, `Initialisation du moteur local (${settings.whisperModel})...`);
      const transcriber = await this.getWhisperPipeline(settings.whisperModel, (pct, msg) => {
        emit('downloading_model', Math.min(45, 15 + Math.round(pct * 0.3)), msg);
      });

      emit('transcribing', 50, 'Décodage audio local (16 kHz)...');
      const pcm = await decodeToFloat32Mono16k(track.path);
      if (pcm.length < 1600) {
        const msg = 'Fichier audio trop court ou vide pour une transcription.';
        this.db.setTrackTranscriptState(trackId, 'no_speech', null, msg, null);
        emit('no_speech', 100, msg);
        return { status: 'no_speech', segments: [], language: null, message: msg };
      }

      emit('transcribing', 65, 'Reconnaissance vocale locale en cours...');
      const windowSamples = 16000 * 30;
      const totalWindows = Math.max(1, Math.ceil(pcm.length / windowSamples));
      const allChunks: { startSec: number; endSec: number; text: string; lang: string | null }[] = [];

      for (let w = 0; w < totalWindows; w++) {
        const sliceStart = w * windowSamples;
        const sliceEnd = Math.min(pcm.length, sliceStart + windowSamples);
        const slice = pcm.subarray(sliceStart, sliceEnd);
        if (slice.length < 1600) continue;

        const offsetSec = sliceStart / 16000;
        const sliceDurationSec = slice.length / 16000;

        let windowLang: string | null = chosenLang && chosenLang !== 'auto' ? chosenLang : null;
        if (!windowLang) {
          windowLang = await this.detectWhisperChunkLanguage(
            transcriber as unknown as Record<string, unknown>,
            slice
          );
        }

        const opts: Record<string, unknown> = {
          return_timestamps: true,
          task: 'transcribe',
        };
        if (windowLang) {
          opts.language = windowLang;
        }

        const pct = Math.min(95, 65 + Math.round(((w + 1) / totalWindows) * 30));
        emit(
          'transcribing',
          pct,
          `Transcription locale (${w + 1}/${totalWindows}${windowLang ? ` · ${windowLang.toUpperCase()}` : ''})...`
        );

        const result = (await transcriber(slice, opts)) as {
          text?: string;
          chunks?: { timestamp: [number, number | null]; text: string }[];
        };

        const chunks = result.chunks ?? [];
        if (chunks.length > 0) {
          for (let idx = 0; idx < chunks.length; idx++) {
            const c = chunks[idx];
            const relStart = typeof c.timestamp?.[0] === 'number' ? c.timestamp[0] : idx * 5;
            const relEnd =
              typeof c.timestamp?.[1] === 'number'
                ? c.timestamp[1]
                : Math.min(sliceDurationSec, relStart + 5);
            allChunks.push({
              startSec: offsetSec + relStart,
              endSec: Math.max(offsetSec + relStart + 0.4, offsetSec + relEnd),
              text: c.text ?? '',
              lang: windowLang,
            });
          }
        } else if (result.text && result.text.trim().length > 0) {
          allChunks.push({
            startSec: offsetSec,
            endSec: offsetSec + sliceDurationSec,
            text: result.text,
            lang: windowLang,
          });
        }
      }

      const fallbackLang = chosenLang !== 'auto' ? chosenLang : null;
      const cleanSegs = allChunks
        .filter((s) => !isHallucinationOrMusicTag(s.text))
        .map((s, idx) => ({
          idx,
          startSec: Number(s.startSec.toFixed(2)),
          endSec: Number(s.endSec.toFixed(2)),
          text: s.text.trim(),
          language: s.lang ?? detectSegmentLanguage(s.text, fallbackLang),
          edited: false,
        }));

      if (cleanSegs.length === 0) {
        const msg = 'Aucune parole intelligible détectée dans cet enregistrement.';
        this.db.setTrackTranscriptState(trackId, 'no_speech', fallbackLang, msg, null);
        emit('no_speech', 100, msg);
        return { status: 'no_speech', segments: [], language: fallbackLang, message: msg };
      }

      const detectedMainLang =
        cleanSegs.find((s) => s.language)?.language ?? fallbackLang;
      const saved = this.db.replaceTranscriptSegments(trackId, cleanSegs);
      emit('done', 100, 'Transcription locale terminée.');
      return {
        status: 'done',
        segments: saved,
        language: detectedMainLang,
        message: 'Transcription locale terminée.',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de la transcription locale';
      this.db.setTrackTranscriptState(trackId, 'error', null, msg, null);
      emit('error', 0, msg);
      return { status: 'error', segments: [], language: null, message: msg };
    }
  }
}

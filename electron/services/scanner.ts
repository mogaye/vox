import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AcousticProfile,
  AudioTrack,
  ScanErrorItem,
  ScanProgress,
} from '../../src/types/audio.js';
import { LibraryDatabase } from './database.js';
import { isPathWithinAuthorizedFolders } from './permissions.js';
import { computeFastContentHash, extractAudioMetadata, isSupportedAudioFile } from './metadata.js';
import { analyzeAcousticProfile, classifyAudioTrack } from './classifier.js';

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

function parseSrtOrVttSidecar(filePath: string): { startSec: number; endSec: number; text: string }[] | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
    const blocks = raw.split(/\r?\n\r?\n+/);
    const segments: { startSec: number; endSec: number; text: string }[] = [];
    const timeRe =
      /(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})/;

    const toSec = (h: string | undefined, m: string, s: string, ms: string) =>
      (h ? Number.parseInt(h, 10) : 0) * 3600 +
      Number.parseInt(m, 10) * 60 +
      Number.parseInt(s, 10) +
      Number.parseInt(ms, 10) / 1000;

    for (const block of blocks) {
      const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const timeIdx = lines.findIndex((l) => timeRe.test(l));
      if (timeIdx === -1) continue;
      const m = lines[timeIdx].match(timeRe);
      if (!m) continue;
      const startSec = toSec(m[1], m[2], m[3], m[4]);
      const endSec = toSec(m[5], m[6], m[7], m[8]);
      const text = lines
        .slice(timeIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .trim();
      if (text.length > 0) {
        segments.push({ startSec, endSec, text });
      }
    }
    return segments.length > 0 ? segments : null;
  } catch {
    return null;
  }
}

export class LibraryScanner {
  private progress: ScanProgress = {
    status: 'idle',
    detectedCount: 0,
    analyzedCount: 0,
    classifiedCount: 0,
    newCount: 0,
    updatedCount: 0,
    duplicateCount: 0,
    missingCount: 0,
    errorCount: 0,
    currentFile: null,
    errors: [],
    startedAt: null,
    finishedAt: null,
  };

  private pauseRequested = false;
  private cancelRequested = false;
  private isRunning = false;
  private listeners: Set<(p: ScanProgress) => void> = new Set();

  constructor(
    private db: LibraryDatabase,
    private artworkCacheDir: string
  ) {}

  onProgress(cb: (p: ScanProgress) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  getProgress(): ScanProgress {
    return { ...this.progress, errors: [...this.progress.errors] };
  }

  hasPendingCheckpoint(): boolean {
    const cp = this.db.getScanCheckpoint();
    return Boolean(cp && (cp.status === 'paused' || cp.status === 'scanning') && cp.pendingFiles.length > 0);
  }

  pause(): void {
    if (this.isRunning) {
      this.pauseRequested = true;
    }
  }

  cancel(): void {
    if (this.isRunning) {
      this.cancelRequested = true;
    }
  }

  private emit(): void {
    const snapshot = this.getProgress();
    for (const cb of this.listeners) {
      cb(snapshot);
    }
  }

  private async collectFilesRecursively(
    dirPath: string,
    authorizedRoots: string[],
    out: string[],
    errors: ScanErrorItem[]
  ): Promise<void> {
    if (this.pauseRequested || this.cancelRequested) return;
    if (!isPathWithinAuthorizedFolders(dirPath, authorizedRoots)) return;

    let entries: fs.Dirent[];
    try {
      entries = await fsp.readdir(dirPath, { withFileTypes: true });
    } catch (err) {
      errors.push({
        path: dirPath,
        message: err instanceof Error ? err.message : 'Dossier inaccessible',
      });
      return;
    }

    for (const entry of entries) {
      if (this.pauseRequested || this.cancelRequested) return;
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        // Ignorer les dossiers système cachés Windows/macOS pour éviter les erreurs d'accès inutiles
        if (entry.name.startsWith('$') || entry.name === 'System Volume Information') continue;
        await this.collectFilesRecursively(fullPath, authorizedRoots, out, errors);
      } else if (entry.isFile() && isSupportedAudioFile(fullPath)) {
        out.push(path.resolve(fullPath));
        this.progress.detectedCount = out.length;
        if (out.length % 40 === 0) {
          this.emit();
          await yieldToEventLoop();
        }
      }
    }
  }

  async startScan(options: { resume?: boolean; analyzeAcoustics?: boolean } = {}): Promise<ScanProgress> {
    if (this.isRunning) return this.getProgress();

    this.isRunning = true;
    this.pauseRequested = false;
    this.cancelRequested = false;

    const settings = this.db.getSettings();
    const useAcoustics = options.analyzeAcoustics ?? settings.analyzeAcoustics;
    const folders = this.db.listAuthorizedFolders().filter((f) => f.enabled);
    const authorizedPaths = folders.map((f) => f.path);

    let pendingFiles: { path: string; rootId: string }[] = [];
    const seenPathsByRoot = new Map<string, Set<string>>();
    for (const f of folders) seenPathsByRoot.set(f.id, new Set());

    const checkpoint = options.resume ? this.db.getScanCheckpoint() : null;

    if (options.resume && checkpoint && checkpoint.pendingFiles.length > 0) {
      pendingFiles = checkpoint.pendingFiles.filter((p) =>
        isPathWithinAuthorizedFolders(p.path, authorizedPaths)
      );
      this.progress = {
        status: 'scanning',
        detectedCount: checkpoint.detectedCount,
        analyzedCount: checkpoint.analyzedCount,
        classifiedCount: checkpoint.classifiedCount,
        newCount: checkpoint.newCount,
        updatedCount: checkpoint.updatedCount,
        duplicateCount: checkpoint.duplicateCount,
        missingCount: checkpoint.missingCount,
        errorCount: checkpoint.errors.length,
        currentFile: null,
        errors: checkpoint.errors,
        startedAt: checkpoint.startedAt ?? Date.now(),
        finishedAt: null,
      };
    } else {
      this.progress = {
        status: 'scanning',
        detectedCount: 0,
        analyzedCount: 0,
        classifiedCount: 0,
        newCount: 0,
        updatedCount: 0,
        duplicateCount: 0,
        missingCount: 0,
        errorCount: 0,
        currentFile: null,
        errors: [],
        startedAt: Date.now(),
        finishedAt: null,
      };
      this.emit();

      // Phase 1 : Détection des fichiers dans tous les dossiers autorisés
      for (const folder of folders) {
        if (!fs.existsSync(folder.path)) {
          this.progress.errors.push({
            path: folder.path,
            message: 'Le dossier autorisé est introuvable sur le disque.',
          });
          this.progress.errorCount = this.progress.errors.length;
          continue;
        }
        const collected: string[] = [];
        await this.collectFilesRecursively(folder.path, authorizedPaths, collected, this.progress.errors);
        const rootSet = seenPathsByRoot.get(folder.id)!;
        for (const p of collected) {
          if (!rootSet.has(p)) {
            rootSet.add(p);
            pendingFiles.push({ path: p, rootId: folder.id });
          }
        }
      }

      // Détecter les fichiers disparus seulement si la collecte n'a pas été interrompue
      if (!this.pauseRequested && !this.cancelRequested) {
        let missingTotal = 0;
        for (const folder of folders) {
          if (fs.existsSync(folder.path)) {
            missingTotal += this.db.markTracksMissingExcept(
              folder.id,
              seenPathsByRoot.get(folder.id) ?? new Set()
            );
          }
        }
        this.progress.missingCount = missingTotal;
      }

      this.progress.detectedCount = pendingFiles.length;
      this.progress.errorCount = this.progress.errors.length;
      this.emit();
    }

    // Phase 2 : Analyse incrémentale non bloquante
    const totalQueue = [...pendingFiles];
    for (let i = 0; i < totalQueue.length; i++) {
      if (this.pauseRequested || this.cancelRequested) {
        const remaining = totalQueue.slice(i);
        this.progress.status = this.pauseRequested ? 'paused' : 'idle';
        this.progress.currentFile = null;
        if (this.pauseRequested) {
          this.db.saveScanCheckpoint({
            status: 'paused',
            pendingFiles: remaining,
            rootIds: folders.map((f) => f.id),
            detectedCount: this.progress.detectedCount,
            analyzedCount: this.progress.analyzedCount,
            classifiedCount: this.progress.classifiedCount,
            newCount: this.progress.newCount,
            updatedCount: this.progress.updatedCount,
            duplicateCount: this.progress.duplicateCount,
            missingCount: this.progress.missingCount,
            errors: this.progress.errors,
            startedAt: this.progress.startedAt,
          });
        }
        this.emit();
        this.isRunning = false;
        return this.getProgress();
      }

      const item = totalQueue[i];
      if (!isPathWithinAuthorizedFolders(item.path, authorizedPaths)) {
        continue;
      }

      this.progress.currentFile = path.basename(item.path);
      this.emit();

      try {
        const stat = await fsp.stat(item.path);
        const existing = this.db.getTrackByPath(item.path);

        // Si déjà connu, non manquant et inchangé, ignorer l'extraction lourde
        if (
          existing &&
          !existing.isMissing &&
          existing.sizeBytes === stat.size &&
          Math.abs(existing.modifiedAtFs - stat.mtimeMs) < 1000 &&
          existing.durationSec !== null
        ) {
          this.progress.analyzedCount++;
          this.progress.classifiedCount++;
          await yieldToEventLoop();
          continue;
        }

        const contentHash = computeFastContentHash(item.path, stat.size);

        // Détecter un fichier déplacé (même empreinte et taille qu'un fichier marqué manquant)
        let movedFrom: AudioTrack | null = null;
        if (!existing) {
          movedFrom = this.db.findMissingTrackByHashAndSize(contentHash, stat.size);
        }

        const meta = await extractAudioMetadata(item.path, this.artworkCacheDir);

        let acoustic: AcousticProfile | null = existing?.acousticProfile ?? null;
        if (useAcoustics && !acoustic) {
          acoustic = await analyzeAcousticProfile(item.path, meta.durationSec);
        }

        const decision = classifyAudioTrack({
          filePath: item.path,
          fileName: path.basename(item.path),
          folderPath: path.dirname(item.path),
          metadata: meta,
          acoustic,
        });

        const now = Date.now();
        const baseTrack = existing ?? movedFrom;
        const track: AudioTrack = {
          id: baseTrack?.id ?? crypto.randomUUID(),
          path: item.path,
          fileName: path.basename(item.path),
          folderPath: path.dirname(item.path),
          authorizedRootId: item.rootId,
          extension: meta.extension,
          format: meta.format,
          sizeBytes: stat.size,
          durationSec: meta.durationSec,
          bitrate: meta.bitrate,
          sampleRate: meta.sampleRate,
          channels: meta.channels,
          codec: meta.codec,
          contentHash,
          createdAtFs: stat.birthtimeMs || stat.ctimeMs,
          modifiedAtFs: stat.mtimeMs,
          addedAt: baseTrack?.addedAt ?? now,
          lastPlayedAt: baseTrack?.lastPlayedAt ?? null,
          playCount: baseTrack?.playCount ?? 0,
          resumePositionSec: baseTrack?.resumePositionSec ?? 0,
          playState: baseTrack?.playState ?? 'unplayed',
          isFavorite: baseTrack?.isFavorite ?? false,
          listenLater: baseTrack?.listenLater ?? false,
          isMissing: false,
          tagTitle: meta.tagTitle,
          tagArtist: meta.tagArtist,
          tagAlbum: meta.tagAlbum,
          tagGenre: meta.tagGenre,
          tagYear: meta.tagYear,
          tagComment: meta.tagComment,
          artworkPath: meta.artworkPath,
          hasMetadata: meta.hasMetadata,
          detectedLanguage: meta.detectedLanguage ?? baseTrack?.detectedLanguage ?? null,
          category:
            baseTrack?.classificationSource === 'manual' ? baseTrack.category : decision.category,
          subcategory:
            baseTrack?.classificationSource === 'manual' ? baseTrack.subcategory : decision.subcategory,
          classificationConfidence:
            baseTrack?.classificationSource === 'manual'
              ? baseTrack.classificationConfidence
              : decision.confidence,
          classificationSource:
            baseTrack?.classificationSource === 'manual' ? 'manual' : decision.source,
          classificationReason:
            baseTrack?.classificationSource === 'manual'
              ? baseTrack.classificationReason
              : decision.reason,
          acousticProfile: acoustic,
          transcriptStatus: baseTrack?.transcriptStatus ?? 'none',
          transcriptLanguage: baseTrack?.transcriptLanguage ?? null,
          transcriptError: baseTrack?.transcriptError ?? null,
          transcriptPreview: baseTrack?.transcriptPreview ?? null,
        };

        this.db.upsertTrack(track);

        // Vérifier la présence éventuelle d'un fichier de sous-titres .srt/.vtt compagnon local
        if (track.transcriptStatus === 'none') {
          const baseNoExt = item.path.slice(0, item.path.length - path.extname(item.path).length);
          const sidecarPath = [`${baseNoExt}.srt`, `${baseNoExt}.vtt`].find((p) => fs.existsSync(p));
          if (sidecarPath) {
            const segs = parseSrtOrVttSidecar(sidecarPath);
            if (segs) {
              this.db.replaceTranscriptSegments(
                track.id,
                segs.map((s, idx) => ({
                  idx,
                  startSec: s.startSec,
                  endSec: s.endSec,
                  text: s.text,
                  language: track.detectedLanguage,
                  edited: false,
                }))
              );
            }
          }
        }

        if (existing || movedFrom) this.progress.updatedCount++;
        else this.progress.newCount++;

        this.progress.analyzedCount++;
        this.progress.classifiedCount++;

        // Sauvegarder un point de reprise toutes les 10 pistes
        if ((i + 1) % 10 === 0) {
          this.db.saveScanCheckpoint({
            status: 'scanning',
            pendingFiles: totalQueue.slice(i + 1),
            rootIds: folders.map((f) => f.id),
            detectedCount: this.progress.detectedCount,
            analyzedCount: this.progress.analyzedCount,
            classifiedCount: this.progress.classifiedCount,
            newCount: this.progress.newCount,
            updatedCount: this.progress.updatedCount,
            duplicateCount: this.progress.duplicateCount,
            missingCount: this.progress.missingCount,
            errors: this.progress.errors,
            startedAt: this.progress.startedAt,
          });
        }
      } catch (err) {
        this.progress.errors.push({
          path: item.path,
          message: err instanceof Error ? err.message : 'Erreur d’analyse audio',
        });
        this.progress.errorCount = this.progress.errors.length;
      }

      this.emit();
      await yieldToEventLoop();
    }

    const now = Date.now();
    for (const folder of folders) {
      if (fs.existsSync(folder.path)) {
        this.db.markFolderScanned(folder.id, now);
      }
    }

    const dupGroups = this.db.getDuplicateGroups();
    this.progress.duplicateCount = dupGroups.reduce((acc, g) => acc + (g.tracks.length - 1), 0);
    this.progress.status = 'completed';
    this.progress.currentFile = null;
    this.progress.finishedAt = now;

    this.db.saveScanCheckpoint({
      status: 'completed',
      pendingFiles: [],
      rootIds: folders.map((f) => f.id),
      detectedCount: this.progress.detectedCount,
      analyzedCount: this.progress.analyzedCount,
      classifiedCount: this.progress.classifiedCount,
      newCount: this.progress.newCount,
      updatedCount: this.progress.updatedCount,
      duplicateCount: this.progress.duplicateCount,
      missingCount: this.progress.missingCount,
      errors: this.progress.errors,
      startedAt: this.progress.startedAt,
    });

    this.emit();
    this.isRunning = false;
    return this.getProgress();
  }
}

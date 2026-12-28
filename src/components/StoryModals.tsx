import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  Mic,
  Pause,
  Play,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { VoxStoryGroup, VoxStoryKind, VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { getVoxMediaUrl } from '../utils/format';
import { VoxAvatar } from './VoxGraphics';

const STORY_GRADIENTS = [
  { id: 'obsidian', label: 'Obsidian', css: 'linear-gradient(145deg, #0D1120 0%, #4B3BFF 56%, #1CE2FF 100%)' },
  { id: 'indigo', label: 'Indigo', css: 'linear-gradient(145deg, #1E1B4B 0%, #3730A3 52%, #2B6FFF 100%)' },
  { id: 'midnight', label: 'Minuit', css: 'linear-gradient(145deg, #06070D 0%, #172554 55%, #0E7490 100%)' },
  { id: 'sunset', label: 'Crépuscule', css: 'linear-gradient(145deg, #3B0764 0%, #9D174D 52%, #EA580C 100%)' },
  { id: 'emerald', label: 'Émeraude', css: 'linear-gradient(145deg, #022C22 0%, #047857 56%, #0891B2 100%)' },
];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    reader.readAsDataURL(file);
  });
}

function relativeTime(ts: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (diffMin < 1) return 'À l’instant';
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  return `Il y a ${h} h`;
}

export const StoryCreatorModal: React.FC<{
  token: string;
  onCreated: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}> = ({ token, onCreated, onClose, onToast }) => {
  const client = getVoxClient();
  const [kind, setKind] = useState<VoxStoryKind>('text');
  const [caption, setCaption] = useState('');
  const [bgGradient, setBgGradient] = useState(STORY_GRADIENTS[0].css);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    };
  }, [mediaPreview]);

  const handleSelectFile = (file: File | undefined) => {
    if (!file) return;
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
  };

  const handlePublish = async () => {
    if (kind === 'text' && !caption.trim()) {
      onToast('Écrivez un message pour publier votre story.');
      return;
    }
    if ((kind === 'image' || kind === 'audio') && !mediaFile) {
      onToast(kind === 'image' ? 'Choisissez une image.' : 'Choisissez un fichier audio.');
      return;
    }
    if (!client.voxCreateStory) {
      onToast('Stories indisponibles hors connexion.');
      return;
    }

    setBusy(true);
    try {
      let mediaPath: string | null = null;
      let durationSec: number | null = null;

      if (mediaFile && (kind === 'image' || kind === 'audio')) {
        const dataUrl = await fileToDataUrl(mediaFile);
        const ext = (mediaFile.name.split('.').pop() || (kind === 'image' ? 'jpg' : 'mp3')).toLowerCase();
        mediaPath = await client.voxUploadBase64(token, dataUrl, ext, 'stories');
        if (kind === 'audio' && mediaPreview) {
          durationSec = await new Promise<number | null>((resolve) => {
            const a = new Audio(mediaPreview);
            a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? a.duration : null);
            a.onerror = () => resolve(null);
          });
        }
      }

      await client.voxCreateStory(token, {
        kind,
        mediaPath,
        caption: caption.trim(),
        bgGradient,
        durationSec,
      });
      onToast('Story publiée pour 24 h !');
      onCreated();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Publication impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Créer une story" onClick={onClose}>
      <div className="resono-story-creator" onClick={(e) => e.stopPropagation()}>
        <div className="resono-story-creator-head">
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Nouvelle story (24 h)</h2>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <div className="resono-story-kind-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'text'}
            className={`resono-story-kind-tab ${kind === 'text' ? 'active' : ''}`}
            onClick={() => {
              setKind('text');
              setMediaFile(null);
              if (mediaPreview) URL.revokeObjectURL(mediaPreview);
              setMediaPreview(null);
            }}
          >
            <Type size={14} /> Texte
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'image'}
            className={`resono-story-kind-tab ${kind === 'image' ? 'active' : ''}`}
            onClick={() => {
              setKind('image');
              setMediaFile(null);
              if (mediaPreview) URL.revokeObjectURL(mediaPreview);
              setMediaPreview(null);
            }}
          >
            <ImageIcon size={14} /> Photo
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'audio'}
            className={`resono-story-kind-tab ${kind === 'audio' ? 'active' : ''}`}
            onClick={() => {
              setKind('audio');
              setMediaFile(null);
              if (mediaPreview) URL.revokeObjectURL(mediaPreview);
              setMediaPreview(null);
            }}
          >
            <Mic size={14} /> Voix
          </button>
        </div>

        {/* Aperçu vertical 9:16 */}
        <div
          className="resono-story-preview"
          style={{ background: kind === 'image' && mediaPreview ? '#06070D' : bgGradient }}
        >
          {kind === 'image' && mediaPreview ? (
            <img src={mediaPreview} alt="Aperçu story" className="resono-story-preview-img" />
          ) : null}

          {kind === 'audio' && (
            <div className="resono-story-audio-badge">
              <div className="resono-story-wave-bars" aria-hidden="true">
                <span /><span /><span /><span /><span />
              </div>
              <span style={{ fontSize: 12, fontWeight: 600 }}>
                {mediaFile ? mediaFile.name : 'Aucun fichier audio sélectionné'}
              </span>
            </div>
          )}

          {caption.trim() && (
            <div className={`resono-story-preview-caption ${kind === 'text' ? 'centered' : ''}`}>
              {caption}
            </div>
          )}

          {kind === 'image' && !mediaPreview && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ position: 'relative', zIndex: 2 }}
              onClick={() => imageInputRef.current?.click()}
            >
              <ImageIcon size={15} /> Choisir une photo
            </button>
          )}
          {kind === 'audio' && !mediaFile && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ position: 'relative', zIndex: 2 }}
              onClick={() => audioInputRef.current?.click()}
            >
              <Mic size={15} /> Choisir un audio
            </button>
          )}
        </div>

        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            handleSelectFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            handleSelectFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {(kind === 'text' || kind === 'audio') && (
          <div className="resono-story-swatches">
            {STORY_GRADIENTS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`resono-story-swatch ${bgGradient === g.css ? 'active' : ''}`}
                style={{ background: g.css }}
                onClick={() => setBgGradient(g.css)}
                aria-label={g.label}
              />
            ))}
          </div>
        )}

        <textarea
          className="resono-story-caption-input"
          placeholder={
            kind === 'text'
              ? 'Partagez un moment, une pensée, une recommandation audio…'
              : 'Ajouter une légende (facultatif)…'
          }
          maxLength={280}
          rows={2}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          {(kind === 'image' || kind === 'audio') && mediaFile && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                kind === 'image' ? imageInputRef.current?.click() : audioInputRef.current?.click()
              }
            >
              Changer
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={handlePublish}>
            {busy ? 'Publication…' : 'Publier la story'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const StoryViewerModal: React.FC<{
  groups: VoxStoryGroup[];
  initialGroupIndex: number;
  currentUser: VoxUser | null;
  token: string | null;
  onClose: () => void;
  onMutated: () => void;
  onOpenAuthor: (userId: string) => void;
  onToast: (msg: string) => void;
}> = ({
  groups,
  initialGroupIndex,
  currentUser,
  token,
  onClose,
  onMutated,
  onOpenAuthor,
  onToast,
}) => {
  const client = getVoxClient();
  const [groupIdx, setGroupIdx] = useState(Math.max(0, Math.min(groups.length - 1, initialGroupIndex)));
  const [storyIdx, setStoryIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentGroup = groups[groupIdx];
  const currentStory = currentGroup?.stories[storyIdx];

  const goNext = () => {
    if (!currentGroup) return onClose();
    if (storyIdx < currentGroup.stories.length - 1) {
      setStoryIdx((i) => i + 1);
      setProgress(0);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx((g) => g + 1);
      setStoryIdx(0);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const goPrev = () => {
    if (storyIdx > 0) {
      setStoryIdx((i) => i - 1);
      setProgress(0);
    } else if (groupIdx > 0) {
      const prevGroup = groups[groupIdx - 1];
      setGroupIdx((g) => g - 1);
      setStoryIdx(Math.max(0, prevGroup.stories.length - 1));
      setProgress(0);
    }
  };

  useEffect(() => {
    if (!currentStory || !token || !client.voxMarkStoryViewed) return;
    if (!currentStory.viewedByMe) {
      client.voxMarkStoryViewed(token, currentStory.id).catch(() => {});
    }
  }, [currentStory?.id, token]);

  // Auto progression
  useEffect(() => {
    if (!currentStory || paused) return;
    if (currentStory.kind === 'audio') return;
    const durationMs = 5500;
    const stepMs = 60;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (stepMs / durationMs) * 100;
        if (next >= 100) {
          window.clearInterval(timer);
          goNext();
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [currentStory?.id, paused, groupIdx, storyIdx]);

  // Sync audio playback if audio story
  useEffect(() => {
    const el = audioRef.current;
    if (!el || currentStory?.kind !== 'audio') return;
    el.muted = muted;
    if (paused) el.pause();
    else el.play().catch(() => {});
  }, [paused, muted, currentStory?.id]);

  if (!currentGroup || !currentStory) return null;

  const isOwn = currentUser?.id === currentStory.authorId;
  const mediaUrl = currentStory.mediaPath ? getVoxMediaUrl(currentStory.mediaPath) : null;

  const handleDelete = async () => {
    if (!token || !client.voxDeleteStory) return;
    try {
      await client.voxDeleteStory(token, currentStory.id);
      onToast('Story supprimée.');
      onMutated();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  return (
    <div className="resono-story-viewer-backdrop" role="dialog" aria-modal="true" aria-label="Lecture de story">
      <div
        className="resono-story-viewer-card"
        style={{ background: currentStory.kind === 'image' ? '#06070D' : currentStory.bgGradient }}
      >
        {/* Segments de progression */}
        <div className="resono-story-progress-row">
          {currentGroup.stories.map((s, idx) => (
            <div key={s.id} className="resono-story-progress-track">
              <div
                className="resono-story-progress-fill"
                style={{
                  width: idx < storyIdx ? '100%' : idx === storyIdx ? `${progress}%` : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* En-tête auteur */}
        <div className="resono-story-viewer-head">
          <button
            type="button"
            className="resono-story-author-btn"
            onClick={() => {
              onClose();
              onOpenAuthor(currentGroup.author.id);
            }}
          >
            <VoxAvatar
              name={currentGroup.author.displayName}
              avatarPath={currentGroup.author.avatarPath}
              size={34}
            />
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#FFFFFF', lineHeight: 1.15 }}>
                {currentGroup.author.displayName}
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.72)' }}>
                {relativeTime(currentStory.createdAt)}
              </div>
            </div>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="resono-story-ctrl-btn"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Reprendre' : 'Pause'}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            {currentStory.kind === 'audio' && (
              <button
                type="button"
                className="resono-story-ctrl-btn"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Activer le son' : 'Couper le son'}
              >
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
            )}
            {isOwn && (
              <button
                type="button"
                className="resono-story-ctrl-btn"
                onClick={handleDelete}
                aria-label="Supprimer cette story"
              >
                <Trash2 size={15} />
              </button>
            )}
            <button
              type="button"
              className="resono-story-ctrl-btn"
              onClick={onClose}
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Zones tactiles gauche / droite */}
        <button
          type="button"
          className="resono-story-tap-zone left"
          onClick={goPrev}
          aria-label="Story précédente"
        />
        <button
          type="button"
          className="resono-story-tap-zone right"
          onClick={goNext}
          aria-label="Story suivante"
        />

        {/* Flèches bureau */}
        <button
          type="button"
          className="resono-story-nav-btn left"
          onClick={goPrev}
          aria-label="Précédent"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="resono-story-nav-btn right"
          onClick={goNext}
          aria-label="Suivant"
        >
          <ChevronRight size={20} />
        </button>

        {/* Contenu de la story */}
        {currentStory.kind === 'image' && mediaUrl && (
          <img src={mediaUrl} alt={currentStory.caption || 'Story'} className="resono-story-viewer-img" />
        )}

        {currentStory.kind === 'audio' && mediaUrl && (
          <div className="resono-story-audio-center">
            <div className={`resono-story-audio-disc ${!paused ? 'playing' : ''}`}>
              <Mic size={34} color="#FFFFFF" />
            </div>
            <div className="resono-story-wave-bars large" aria-hidden="true">
              <span /><span /><span /><span /><span /><span /><span />
            </div>
            <audio
              ref={audioRef}
              src={mediaUrl}
              autoPlay
              muted={muted}
              onTimeUpdate={(e) => {
                const a = e.currentTarget;
                if (a.duration > 0) setProgress((a.currentTime / a.duration) * 100);
              }}
              onEnded={goNext}
            />
          </div>
        )}

        {currentStory.caption && (
          <div
            className={`resono-story-viewer-caption ${currentStory.kind === 'text' ? 'centered' : ''}`}
          >
            {currentStory.caption}
          </div>
        )}

        {isOwn && (
          <div className="resono-story-views-foot">
            <Eye size={13} />
            <span>{currentStory.viewsCount} vue{currentStory.viewsCount > 1 ? 's' : ''}</span>
          </div>
        )}
      </div>
    </div>
  );
};

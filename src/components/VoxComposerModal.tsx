import React, { useRef, useState } from 'react';
import {
  Check,
  Crop,
  Eye,
  FileAudio,
  Image as ImageIcon,
  Layers,
  Mic,
  Pause,
  Play,
  Save,
  Send,
  Sparkles,
  Square,
  Type,
  X,
} from 'lucide-react';
import type {
  VoxImageMedia,
  VoxPost,
  VoxPostKind,
  VoxPostMedia,
  VoxUser,
  VoxVisibility,
} from '../types/vox';
import { VOX_CATEGORIES } from '../types/vox';
import { getVoxClient } from '../api/client';
import { getVoxMediaUrl } from '../utils/format';
import { AUDIO_COVER_TEMPLATES, VoxAvatar } from './VoxGraphics';
import { PosterStudio } from './PosterStudio';
import { ImageCropModal, type CropAspect } from './ImageCropModal';

interface VoxComposerModalProps {
  initialKind?: VoxPostKind;
  draftPost?: VoxPost | null;
  currentUser: VoxUser;
  token: string;
  onPublished: () => void;
  onClose: () => void;
}

interface PendingImageItem {
  id: string;
  previewDataUrl: string;
  uploadedPath?: string;
  aspect: CropAspect;
  caption: string;
}

export const VoxComposerModal: React.FC<VoxComposerModalProps> = ({
  initialKind = 'text',
  draftPost = null,
  currentUser,
  token,
  onPublished,
  onClose,
}) => {
  const client = getVoxClient();

  const [kind, setKind] = useState<VoxPostKind>(draftPost?.kind ?? initialKind);
  const [title, setTitle] = useState(draftPost?.title ?? '');
  const [body, setBody] = useState(draftPost?.body ?? '');
  const [category, setCategory] = useState(draftPost?.category ?? 'Général');
  const [hashtagsRaw, setHashtagsRaw] = useState(
    draftPost?.hashtags.map((h) => `#${h}`).join(' ') ?? ''
  );
  const [mentionsRaw, setMentionsRaw] = useState(
    draftPost?.mentions.map((m) => `@${m}`).join(' ') ?? ''
  );
  const [visibility, setVisibility] = useState<VoxVisibility>(draftPost?.visibility ?? 'public');
  const [allowComments, setAllowComments] = useState(draftPost?.allowComments ?? true);

  // Médias photos
  const [images, setImages] = useState<PendingImageItem[]>(() =>
    (draftPost?.media.images ?? []).map((img) => ({
      id: img.id,
      previewDataUrl: getVoxMediaUrl(img.path) ?? '',
      uploadedPath: img.path,
      aspect: img.aspect,
      caption: img.caption ?? '',
    }))
  );
  const [croppingIdx, setCroppingIdx] = useState<number | null>(null);

  // Poster
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(
    draftPost?.media.poster?.path ? getVoxMediaUrl(draftPost.media.poster.path) : null
  );
  const [posterUploadedPath, setPosterUploadedPath] = useState<string | null>(
    draftPost?.media.poster?.path ?? null
  );
  const [posterTemplateId, setPosterTemplateId] = useState<string | undefined>(
    draftPost?.media.poster?.templateId
  );
  const [showPosterStudio, setShowPosterStudio] = useState(false);

  // Audio social VOX
  const [audioTitle, setAudioTitle] = useState(draftPost?.media.audio?.title ?? '');
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioUploadedPath, setAudioUploadedPath] = useState<string | null>(
    draftPost?.media.audio?.path ?? null
  );
  const [audioDuration, setAudioDuration] = useState<number | null>(
    draftPost?.media.audio?.durationSec ?? null
  );
  const [audioCoverTemplate, setAudioCoverTemplate] = useState<string>(
    draftPost?.media.audio?.coverTemplateId ?? 'vox_pulse'
  );
  const [audioCoverDataUrl, setAudioCoverDataUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const [previewMode, setPreviewMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Lecture fichier impossible.'));
      reader.readAsDataURL(file);
    });

  const handleSelectImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: PendingImageItem[] = [];
    for (const f of Array.from(files)) {
      const dataUrl = await readFileAsDataUrl(f);
      added.push({
        id: crypto.randomUUID(),
        previewDataUrl: dataUrl,
        aspect: 'original',
        caption: '',
      });
    }
    setImages((prev) => {
      const combined = [...prev, ...added];
      if (kind === 'photo' && combined.length > 1) setKind('multi_photo');
      return combined;
    });
  };

  const handleSelectPosterFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const dataUrl = await readFileAsDataUrl(f);
    setPosterPreviewUrl(dataUrl);
    setPosterUploadedPath(null);
    setPosterTemplateId(undefined);
  };

  const handleSelectAudioFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const dataUrl = await readFileAsDataUrl(f);
    setAudioDataUrl(dataUrl);
    setAudioUploadedPath(null);
    if (!audioTitle) setAudioTitle(f.name.replace(/\.[^.]+$/, ''));

    // Mesurer la durée réelle de l'audio avant publication
    const tmpAudio = new Audio(dataUrl);
    tmpAudio.onloadedmetadata = () => {
      if (Number.isFinite(tmpAudio.duration)) {
        setAudioDuration(Math.round(tmpAudio.duration));
      }
    };
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          setAudioDataUrl(String(reader.result));
          setAudioUploadedPath(null);
          if (!audioTitle) setAudioTitle('Note vocale VOX');
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
      setRecordingSec(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch {
      setError('Accès au microphone refusé ou indisponible sur cet appareil.');
    }
  };

  const stopRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setAudioDuration(recordingSec);
    setRecording(false);
  };

  const togglePreviewAudio = () => {
    const src = audioDataUrl || (audioUploadedPath ? getVoxMediaUrl(audioUploadedPath) : null);
    if (!src) return;
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
      previewAudioRef.current.onended = () => setPreviewPlaying(false);
    }
    const el = previewAudioRef.current;
    if (previewPlaying) {
      el.pause();
      setPreviewPlaying(false);
    } else {
      el.src = src;
      el.play().then(() => setPreviewPlaying(true)).catch(() => {});
    }
  };

  const handleSubmit = async (status: 'published' | 'draft') => {
    setError(null);
    if (
      status === 'published' &&
      !body.trim() &&
      !title.trim() &&
      images.length === 0 &&
      !posterPreviewUrl &&
      !audioDataUrl &&
      !audioUploadedPath
    ) {
      setError('Ajoutez du texte ou un média avant de publier.');
      return;
    }

    setBusy(true);
    try {
      const media: VoxPostMedia = {};

      if (images.length > 0) {
        const uploadedImgs: VoxImageMedia[] = [];
        for (const img of images) {
          const p =
            img.uploadedPath ||
            (await client.voxUploadBase64(token, img.previewDataUrl, 'jpg', 'photos'));
          uploadedImgs.push({
            id: img.id,
            path: p,
            aspect: img.aspect,
            caption: img.caption || undefined,
          });
        }
        media.images = uploadedImgs;
      }

      if (posterPreviewUrl) {
        const p =
          posterUploadedPath ||
          (await client.voxUploadBase64(token, posterPreviewUrl, 'png', 'posters'));
        media.poster = {
          path: p,
          templateId: posterTemplateId,
          headline: title || undefined,
        };
      }

      if (audioDataUrl || audioUploadedPath) {
        const p =
          audioUploadedPath ||
          (await client.voxUploadBase64(token, audioDataUrl!, 'webm', 'social-audio'));
        let coverPath = draftPost?.media.audio?.coverPath ?? null;
        if (audioCoverDataUrl) {
          coverPath = await client.voxUploadBase64(token, audioCoverDataUrl, 'jpg', 'covers');
        }
        media.audio = {
          path: p,
          title: audioTitle.trim() || title.trim() || 'Audio VOX',
          description: body.trim() || undefined,
          coverPath,
          coverTemplateId: audioCoverTemplate,
          category,
          durationSec: audioDuration,
        };
      }

      const tags = hashtagsRaw
        .split(/[\s,]+/)
        .map((s) => s.replace(/^#/, '').trim())
        .filter(Boolean);
      const mentions = mentionsRaw
        .split(/[\s,]+/)
        .map((s) => s.replace(/^@/, '').trim())
        .filter(Boolean);

      await client.voxCreatePost(token, {
        id: draftPost?.id,
        kind,
        status,
        visibility,
        title: title.trim() || null,
        body: body.trim(),
        category,
        hashtags: tags,
        mentions,
        allowComments,
        language: currentUser.language || 'fr',
        country: currentUser.country || '',
        media,
      });

      onPublished();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    } finally {
      setBusy(false);
    }
  };

  const KIND_TABS: { k: VoxPostKind; label: string; icon: React.ReactNode }[] = [
    { k: 'text', label: 'Texte', icon: <Type size={14} /> },
    { k: 'photo', label: 'Photo', icon: <ImageIcon size={14} /> },
    { k: 'multi_photo', label: 'Galerie', icon: <Layers size={14} /> },
    { k: 'poster', label: 'Poster / Affiche', icon: <Sparkles size={14} /> },
    { k: 'audio', label: 'Audio VOX', icon: <Mic size={14} /> },
    { k: 'combined', label: 'Combiné', icon: <FileAudio size={14} /> },
  ];

  const showImageTools = kind === 'photo' || kind === 'multi_photo' || kind === 'combined';
  const showPosterTools = kind === 'poster' || kind === 'combined';
  const showAudioTools = kind === 'audio' || kind === 'combined';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 740 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Créer une publication sur VOX</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => setPreviewMode((v) => !v)}>
              <Eye size={14} /> {previewMode ? 'Éditeur' : 'Prévisualiser'}
            </button>
            <button className="btn btn-icon btn-ghost" onClick={onClose}>
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Sélecteur du type de publication */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          {KIND_TABS.map((t) => (
            <button
              key={t.k}
              className={`btn ${kind === t.k ? 'btn-primary' : ''}`}
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => setKind(t.k)}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {previewMode ? (
          <div className="vox-post-card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={38} />
              <div>
                <div style={{ fontWeight: 700 }}>{currentUser.displayName}</div>
                <div style={{ fontSize: 12, color: '#A5A5B8' }}>
                  @{currentUser.handle} · {category} · {visibility}
                </div>
              </div>
            </div>
            {title && <h3 style={{ margin: 0 }}>{title}</h3>}
            {body && <div style={{ whiteSpace: 'pre-wrap' }}>{body}</div>}
            {posterPreviewUrl && (
              <div className="vox-poster-frame">
                <img src={posterPreviewUrl} alt="" className="vox-natural-media" />
              </div>
            )}
            {images.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: images.length > 1 ? '1fr 1fr' : '1fr', gap: 8 }}>
                {images.map((im) => (
                  <img
                    key={im.id}
                    src={im.previewDataUrl}
                    alt=""
                    className="vox-natural-media"
                    style={{ borderRadius: 12, maxHeight: 320 }}
                  />
                ))}
              </div>
            )}
            {(audioDataUrl || audioUploadedPath) && (
              <div className="glass-card" style={{ padding: 12 }}>
                <strong>Audio VOX :</strong> {audioTitle || 'Sans titre'} ({audioDuration ?? 0} s)
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              className="select-input"
              placeholder="Titre (facultatif)…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <textarea
              className="select-input"
              rows={4}
              placeholder="Partagez une pensée, une actualité, une légende… Utilisez #hashtags, @mentions et émojis ✨"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />

            {/* Outils Photos */}
            {showImageTools && (
              <div className="glass-card" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>
                    Photographies ({images.length})
                  </span>
                  <button className="btn" onClick={() => imgInputRef.current?.click()}>
                    <ImageIcon size={14} /> Choisir depuis l’appareil
                  </button>
                  <input
                    ref={imgInputRef}
                    type="file"
                    accept="image/*"
                    multiple={kind !== 'photo'}
                    style={{ display: 'none' }}
                    onChange={(e) => handleSelectImages(e.target.files)}
                  />
                </div>
                {images.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10 }}>
                    {images.map((im, idx) => (
                      <div key={im.id} style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.12)' }}>
                        <img
                          src={im.previewDataUrl}
                          alt=""
                          className="vox-natural-media"
                          style={{ height: 110 }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: 4, background: 'rgba(5,5,10,0.8)' }}>
                          <button
                            className="btn btn-ghost"
                            style={{ padding: '2px 6px', fontSize: 11 }}
                            onClick={() => setCroppingIdx(idx)}
                          >
                            <Crop size={12} /> Rogner
                          </button>
                          <button
                            className="btn btn-ghost"
                            style={{ padding: 3 }}
                            onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <X size={12} color="#fb7185" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Outils Posters & Affiches */}
            {showPosterTools && (
              <div className="glass-card" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>Poster / Affiche</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn" onClick={() => posterInputRef.current?.click()}>
                      <ImageIcon size={14} /> Importer une affiche
                    </button>
                    <button className="btn btn-primary" onClick={() => setShowPosterStudio(true)}>
                      <Sparkles size={14} /> Créer avec le Studio
                    </button>
                    <input
                      ref={posterInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleSelectPosterFile(e.target.files)}
                    />
                  </div>
                </div>
                {posterPreviewUrl && (
                  <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <img
                      src={posterPreviewUrl}
                      alt="Affiche"
                      style={{ width: 96, borderRadius: 10, filter: 'none' }}
                    />
                    <button
                      className="btn"
                      style={{ color: '#fb7185' }}
                      onClick={() => {
                        setPosterPreviewUrl(null);
                        setPosterUploadedPath(null);
                      }}
                    >
                      Retirer l’affiche
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Outils Audio VOX */}
            {showAudioTools && (
              <div className="glass-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>Audio social VOX</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {recording ? (
                      <button className="btn" style={{ background: '#dc2626' }} onClick={stopRecording}>
                        <Square size={13} /> Arrêter ({recordingSec} s)
                      </button>
                    ) : (
                      <button className="btn btn-primary" onClick={startRecording}>
                        <Mic size={14} /> Enregistrer ma voix
                      </button>
                    )}
                    <button className="btn" onClick={() => audioInputRef.current?.click()}>
                      <FileAudio size={14} /> Importer un audio
                    </button>
                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleSelectAudioFile(e.target.files)}
                    />
                  </div>
                </div>

                {(audioDataUrl || audioUploadedPath) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.04)', padding: 8, borderRadius: 10 }}>
                    <button className="btn btn-primary btn-icon" onClick={togglePreviewAudio}>
                      {previewPlaying ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    <input
                      className="select-input"
                      style={{ flex: 1 }}
                      placeholder="Titre de l’audio VOX…"
                      value={audioTitle}
                      onChange={(e) => setAudioTitle(e.target.value)}
                    />
                    <button className="btn" onClick={() => coverInputRef.current?.click()}>
                      Couverture
                    </button>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setAudioCoverDataUrl(await readFileAsDataUrl(f));
                      }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, color: '#A5A5B8' }}>Couverture intégrée :</span>
                  {AUDIO_COVER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      className="btn"
                      style={{
                        padding: '3px 9px',
                        fontSize: 11.5,
                        borderColor: audioCoverTemplate === tpl.id ? '#20D9FF' : undefined,
                      }}
                      onClick={() => setAudioCoverTemplate(tpl.id)}
                    >
                      <span
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 4,
                          background: tpl.gradient,
                        }}
                      />
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Métadonnées de publication */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <select
                className="select-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {VOX_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    Catégorie : {c}
                  </option>
                ))}
              </select>

              <select
                className="select-input"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as VoxVisibility)}
              >
                <option value="public">Visibilité : Public (Monde)</option>
                <option value="followers">Visibilité : Abonnés uniquement</option>
                <option value="private">Visibilité : Privé</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input
                className="select-input"
                placeholder="Hashtags (ex: #voix #art)"
                value={hashtagsRaw}
                onChange={(e) => setHashtagsRaw(e.target.value)}
              />
              <input
                className="select-input"
                placeholder="Identifier (@pseudo)"
                value={mentionsRaw}
                onChange={(e) => setMentionsRaw(e.target.value)}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#A5A5B8' }}>
              <input
                type="checkbox"
                checked={allowComments}
                onChange={(e) => setAllowComments(e.target.checked)}
              />
              Autoriser les commentaires sur cette publication
            </label>
          </div>
        )}

        {error && <div style={{ color: '#fb7185', fontSize: 12.5, marginTop: 10 }}>{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
          <button
            className="btn"
            disabled={busy}
            onClick={() => handleSubmit('draft')}
          >
            <Save size={14} /> Enregistrer en brouillon
          </button>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn" onClick={onClose} disabled={busy}>
              Annuler
            </button>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => handleSubmit('published')}
            >
              <Check size={15} /> {busy ? 'Publication…' : 'Publier sur VOX'}
            </button>
          </div>
        </div>
      </div>

      {croppingIdx !== null && images[croppingIdx] && (
        <ImageCropModal
          srcDataUrl={images[croppingIdx].previewDataUrl}
          initialAspect={images[croppingIdx].aspect}
          onConfirm={(croppedUrl, aspect) => {
            setImages((prev) =>
              prev.map((item, i) =>
                i === croppingIdx
                  ? { ...item, previewDataUrl: croppedUrl, uploadedPath: undefined, aspect }
                  : item
              )
            );
            setCroppingIdx(null);
          }}
          onCancel={() => setCroppingIdx(null)}
        />
      )}

      {showPosterStudio && (
        <PosterStudio
          onConfirm={(dataUrl, templateId, headlineText) => {
            setPosterPreviewUrl(dataUrl);
            setPosterUploadedPath(null);
            setPosterTemplateId(templateId);
            if (!title) setTitle(headlineText);
            setShowPosterStudio(false);
          }}
          onCancel={() => setShowPosterStudio(false)}
        />
      )}
    </div>
  );
};

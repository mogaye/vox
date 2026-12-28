import React, { useState } from 'react';
import {
  Bookmark,
  Edit3,
  ExternalLink,
  Flag,
  Heart,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Play,
  Repeat2,
  Send,
  Share2,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { VoxCollection, VoxComment, VoxConversation, VoxPost, VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { formatDateRelative, formatDuration, getVoxMediaUrl } from '../utils/format';
import { buildVoxShareUrl } from '../utils/voxRouter';
import { AUDIO_COVER_TEMPLATES, VoxAvatar } from './VoxGraphics';
import { VoxRichText } from './VoxRichText';

interface VoxPostCardProps {
  post: VoxPost;
  pastelIndex?: number;
  knownUsers?: VoxUser[];
  currentUser: VoxUser | null;
  token: string | null;
  webUrl?: string | null;
  socialAudioActiveId: string | null;
  socialAudioPlaying: boolean;
  socialAudioTime: number;
  socialAudioDuration: number;
  collections: VoxCollection[];
  conversations: VoxConversation[];
  onToggleSocialAudio: (post: VoxPost) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenHandle?: (handle: string) => void;
  onOpenTag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
  onEditPost?: (post: VoxPost) => void;
  onRequireAuth: () => void;
  onPostMutated: () => void;
  onToast: (msg: string) => void;
}

export const VoxPostCard: React.FC<VoxPostCardProps> = ({
  post,
  pastelIndex = 0,
  knownUsers = [],
  currentUser,
  token,
  webUrl = null,
  socialAudioActiveId,
  socialAudioPlaying,
  socialAudioTime,
  socialAudioDuration,
  collections,
  conversations,
  onToggleSocialAudio,
  onOpenAuthor,
  onOpenHandle,
  onOpenTag,
  onOpenPost,
  onEditPost,
  onRequireAuth,
  onPostMutated,
  onToast,
}) => {
  const client = getVoxClient();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<VoxComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [replyParentId, setReplyParentId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [saveColOpen, setSaveColOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment'; id: string } | null>(null);
  const [reportStep, setReportStep] = useState<1 | 2 | 3>(1);
  const [reportCategory, setReportCategory] = useState('Contenu inapproprié');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [reactionEmoji, setReactionEmoji] = useState('🔥');

  const safeOpenHandle = (h: string) => {
    if (onOpenHandle) onOpenHandle(h);
    else if (post.author && post.author.handle.toLowerCase() === h.toLowerCase()) onOpenAuthor(post.author.id);
  };
  const safeOpenTag = (t: string) => {
    if (onOpenTag) onOpenTag(t);
  };
  const safeOpenPost = (pid: string) => {
    if (onOpenPost) onOpenPost(pid);
  };

  const isPlayingThis = socialAudioActiveId === post.id && socialAudioPlaying;

  const loadComments = async () => {
    const list = await client.voxListComments(token, post.id);
    setComments(list);
  };

  const handleToggleComments = async () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next) await loadComments();
  };

  const handleLike = async () => {
    if (!token) return onRequireAuth();
    await client.voxToggleLike(token, post.id);
    onPostMutated();
  };

  const handleSave = async (collectionId?: string) => {
    if (!token) return onRequireAuth();
    const saved = await client.voxToggleSavePost(token, post.id, collectionId);
    setSaveColOpen(false);
    onToast(saved ? 'Enregistré dans votre collection.' : 'Retiré de vos favoris.');
    onPostMutated();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return onRequireAuth();
    if (!commentText.trim()) return;
    await client.voxAddComment(token, post.id, commentText, replyParentId);
    setCommentText('');
    setReplyParentId(null);
    await loadComments();
    onPostMutated();
  };

  const handleRepost = async () => {
    if (!token) return onRequireAuth();
    await client.voxCreatePost(token, {
      kind: 'text',
      status: 'published',
      visibility: 'public',
      body: post.title ? `Partagé : ${post.title}` : 'Partagé sur VOX',
      category: post.category,
      repostOfId: post.id,
      media: {},
    });
    setShareOpen(false);
    onToast('Publication partagée sur votre fil VOX.');
    onPostMutated();
  };

  const handleSendInDm = async (convId: string) => {
    if (!token) return onRequireAuth();
    await client.voxSendMessage(token, convId, {
      body: post.title || post.body.slice(0, 80) || 'Publication VOX partagée',
      attachmentType: 'post',
      sharedPostId: post.id,
    });
    setShareOpen(false);
    onToast('Publication envoyée en message privé.');
  };

  const handleCopyLink = async () => {
    const shareUrl = buildVoxShareUrl(webUrl, { page: 'vox_post', postId: post.id });
    try {
      await navigator.clipboard.writeText(shareUrl);
      onToast(`Lien copié : ${shareUrl}`);
    } catch {
      onToast(shareUrl);
    }
    setShareOpen(false);
  };

  const handleNativeShare = async () => {
    const shareUrl = buildVoxShareUrl(webUrl, { page: 'vox_post', postId: post.id });
    if (navigator.share) {
      await navigator
        .share({
          title: post.title || `Publication de ${post.author?.displayName ?? 'VOX'}`,
          text: post.body.slice(0, 140),
          url: shareUrl,
        })
        .catch(() => {});
      setShareOpen(false);
    } else {
      await handleCopyLink();
    }
  };

  const renderComment = (c: VoxComment, isReply = false) => (
    <div
      key={c.id}
      style={{
        marginLeft: isReply ? 28 : 0,
        padding: '8px 10px',
        borderRadius: 12,
        background: 'rgba(255,255,255,0.04)',
        borderLeft: isReply ? '2px solid rgba(32,217,255,0.4)' : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
          onClick={() => c.author && onOpenAuthor(c.author.id)}
        >
          <VoxAvatar name={c.author?.displayName ?? 'VOX'} avatarPath={c.author?.avatarPath} size={24} />
          <span style={{ fontWeight: 600, fontSize: 12.5 }}>{c.author?.displayName ?? 'Membre'}</span>
          <span style={{ fontSize: 11, color: '#7C7D96' }}>{formatDateRelative(c.createdAt)}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className="btn btn-ghost"
            style={{ padding: '2px 6px', fontSize: 11.5 }}
            onClick={async () => {
              if (!token) return onRequireAuth();
              await client.voxToggleCommentLike(token, c.id);
              await loadComments();
            }}
          >
            <Heart size={12} color={c.likedByMe ? '#B44AFF' : '#A5A5B8'} fill={c.likedByMe ? '#B44AFF' : 'none'} />
            {c.likesCount > 0 && <span>{c.likesCount}</span>}
          </button>
          {!isReply && (
            <button
              className="btn btn-ghost"
              style={{ padding: '2px 6px', fontSize: 11 }}
              onClick={() => setReplyParentId(c.id)}
            >
              Répondre
            </button>
          )}
          {(currentUser?.id === c.authorId || currentUser?.role === 'admin') && (
            <button
              className="btn btn-ghost"
              style={{ padding: 3 }}
              onClick={async () => {
                if (!token) return;
                await client.voxDeleteComment(token, c.id);
                await loadComments();
                onPostMutated();
              }}
              title="Supprimer ce commentaire"
            >
              <Trash2 size={12} color="#fb7185" />
            </button>
          )}
          {currentUser && currentUser.id !== c.authorId && (
            <button
              className="btn btn-ghost"
              style={{ padding: 3 }}
              onClick={() => setReportTarget({ type: 'comment', id: c.id })}
              title="Signaler ce commentaire"
            >
              <Flag size={11} color="#A5A5B8" />
            </button>
          )}
        </div>
      </div>
      <div style={{ fontSize: 13, marginTop: 4, whiteSpace: 'pre-wrap' }}>
        <VoxRichText text={c.body} knownUsers={knownUsers} onOpenTag={safeOpenTag} onOpenHandle={safeOpenHandle} />
      </div>
      {c.replies && c.replies.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
          {c.replies.map((r) => renderComment(r, true))}
        </div>
      )}
    </div>
  );

  const renderPosterBlock = () => {
    if (!post.media.poster?.path) return null;
    const posterUrl = getVoxMediaUrl(post.media.poster.path);
    if (!posterUrl) return null;
    return (
      <div className="vox-poster-frame" onClick={() => setLightboxUrl(posterUrl)} style={{ cursor: 'zoom-in' }}>
        <img
          src={posterUrl}
          alt={post.media.poster.headline || post.title || 'Affiche VOX'}
          className="vox-natural-media"
        />
      </div>
    );
  };

  const renderImagesBlock = () => {
    const imgs = post.media.images ?? [];
    if (imgs.length === 0) return null;
    if (imgs.length === 3) {
      return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.65fr', gap: 10 }}>
          {imgs.map((img, i) => {
            const url = getVoxMediaUrl(img.path);
            if (!url) return null;
            return (
              <div
                key={img.id}
                onClick={() => setLightboxUrl(url)}
                style={{
                  borderRadius: 16,
                  overflow: 'hidden',
                  cursor: 'zoom-in',
                  height: 196,
                  background: 'rgba(15, 23, 42, 0.06)',
                }}
              >
                <img
                  src={url}
                  alt={img.caption || post.title || `Photo ${i + 1}`}
                  className="vox-natural-media"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            );
          })}
        </div>
      );
    }
    const cols = imgs.length === 1 ? '1fr' : '1fr 1fr';
    return (
      <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 10 }}>
        {imgs.map((img) => {
          const url = getVoxMediaUrl(img.path);
          if (!url) return null;
          const aspectCss =
            img.aspect === 'portrait'
              ? '3 / 4'
              : img.aspect === 'square'
                ? '1 / 1'
                : img.aspect === 'landscape'
                  ? '16 / 9'
                  : undefined;
          return (
            <div
              key={img.id}
              onClick={() => setLightboxUrl(url)}
              style={{
                borderRadius: 16,
                overflow: 'hidden',
                cursor: 'zoom-in',
                maxHeight: imgs.length === 1 ? 460 : 260,
                background: 'rgba(15, 23, 42, 0.06)',
              }}
            >
              <img
                src={url}
                alt={img.caption || post.title || 'Photo VOX'}
                className="vox-natural-media"
                style={{
                  height: '100%',
                  maxHeight: imgs.length === 1 ? 460 : 260,
                  aspectRatio: aspectCss,
                }}
              />
            </div>
          );
        })}
      </div>
    );
  };

  const renderSocialAudioBlock = () => {
    const aud = post.media.audio;
    if (!aud?.path) return null;
    const coverUrl = aud.coverPath ? getVoxMediaUrl(aud.coverPath) : null;
    const tpl = AUDIO_COVER_TEMPLATES.find((t) => t.id === aud.coverTemplateId) ?? AUDIO_COVER_TEMPLATES[0];
    const total = isPlayingThis && socialAudioDuration > 0 ? socialAudioDuration : aud.durationSec ?? 0;
    const pct = total > 0 && socialAudioActiveId === post.id ? Math.min(100, (socialAudioTime / total) * 100) : 0;

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '10px 12px',
          borderRadius: 14,
          background: 'rgba(5, 5, 10, 0.55)',
          border: '1px solid rgba(32, 217, 255, 0.25)',
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            overflow: 'hidden',
            background: tpl.gradient,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {coverUrl ? (
            <img src={coverUrl} alt={aud.title} className="vox-natural-media" style={{ height: '100%' }} />
          ) : (
            <Volume2 size={20} color={tpl.accent} />
          )}
        </div>

        <button
          className="btn btn-primary btn-icon"
          style={{ width: 38, height: 38, flexShrink: 0 }}
          onClick={() => onToggleSocialAudio(post)}
          title={isPlayingThis ? 'Mettre en pause' : 'Écouter cet audio VOX'}
        >
          {isPlayingThis ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                fontWeight: 600,
                fontSize: 13.5,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {aud.title || 'Publication audio VOX'}
            </span>
            <span
              className="pill"
              style={{
                fontSize: 10,
                padding: '1px 7px',
                background: 'rgba(32, 217, 255, 0.14)',
                color: '#20D9FF',
              }}
            >
              Audio VOX
            </span>
          </div>
          <div style={{ height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.12)', marginTop: 6, overflow: 'hidden' }}>
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #852BFF, #20D9FF)',
                transition: 'width 0.15s linear',
              }}
            />
          </div>
          <div style={{ fontSize: 11, color: '#A5A5B8', marginTop: 3 }}>
            {aud.category} · {formatDuration(total)}
          </div>
        </div>
      </div>
    );
  };

  const kindBadgeLabel: Record<VoxPost['kind'], string> = {
    text: 'Publication',
    photo: 'Photo',
    multi_photo: 'Galerie',
    poster: 'Poster / Affiche',
    audio: 'Audio VOX',
    combined: 'Multimédia',
  };

  const pastelClass = `pastel-${pastelIndex % 4}`;

  return (
    <article className={`vox-post-card ${pastelClass}`}>
      {/* En-tête auteur */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', minWidth: 0 }}
          onClick={() => post.author && onOpenAuthor(post.author.id)}
        >
          <VoxAvatar
            name={post.author?.displayName ?? 'Membre VOX'}
            avatarPath={post.author?.avatarPath}
            size={42}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: 14.5 }}>
                {post.author?.displayName ?? 'Membre VOX'}
              </span>
              <span style={{ fontSize: 12.5, color: '#7C7D96' }}>@{post.author?.handle}</span>
              <button
                type="button"
                className="vox-inline-link"
                style={{ fontSize: 12, color: '#7C7D96', fontWeight: 400 }}
                onClick={(e) => {
                  e.stopPropagation();
                  safeOpenPost(post.id);
                }}
                title="Ouvrir le lien de cette publication"
              >
                · {formatDateRelative(post.createdAt)}
              </button>
            </div>
            <div style={{ fontSize: 11.5, color: '#A5A5B8', display: 'flex', gap: 8 }}>
              <span>{kindBadgeLabel[post.kind]}</span>
              <span>· {post.category}</span>
              {post.country && <span>· {post.country}</span>}
            </div>
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          <button
            className="btn btn-icon"
            style={{
              width: 32,
              height: 32,
              padding: 0,
              background: 'rgba(255,255,255,0.75)',
              borderColor: 'rgba(15,23,42,0.08)',
              color: 'var(--text-primary)',
            }}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MoreHorizontal size={16} />
          </button>
          {menuOpen && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: 36,
                width: 210,
                zIndex: 35,
                background: '#12121D',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 14,
                padding: 6,
                boxShadow: '0 16px 40px rgba(0,0,0,0.75)',
              }}
            >
              {currentUser?.id === post.authorId && onEditPost && (
                <button
                  className="nav-item"
                  style={{ padding: '7px 10px', fontSize: 12.5 }}
                  onClick={() => {
                    setMenuOpen(false);
                    onEditPost(post);
                  }}
                >
                  <Edit3 size={14} /> Modifier
                </button>
              )}
              {(currentUser?.id === post.authorId || currentUser?.role === 'admin') && (
                <button
                  className="nav-item"
                  style={{ color: '#fb7185', padding: '7px 10px', fontSize: 12.5 }}
                  onClick={async () => {
                    if (!token) return;
                    await client.voxDeletePost(token, post.id);
                    setMenuOpen(false);
                    onToast('Publication supprimée.');
                    onPostMutated();
                  }}
                >
                  <Trash2 size={14} /> Supprimer
                </button>
              )}
              {currentUser && currentUser.id !== post.authorId && (
                <button
                  className="nav-item"
                  style={{ padding: '7px 10px', fontSize: 12.5 }}
                  onClick={() => {
                    setMenuOpen(false);
                    setReportTarget({ type: 'post', id: post.id });
                  }}
                >
                  <Flag size={14} /> Signaler
                </button>
              )}
              <button
                className="nav-item"
                style={{ padding: '7px 10px', fontSize: 12.5 }}
                onClick={() => {
                  setMenuOpen(false);
                  safeOpenPost(post.id);
                }}
              >
                <ExternalLink size={14} /> Ouvrir la vue complète
              </button>
              <button
                className="nav-item"
                style={{ padding: '7px 10px', fontSize: 12.5 }}
                onClick={handleCopyLink}
              >
                <Link2 size={14} /> Copier le lien
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Corps adapté au format */}
      {post.title && (
        <h3
          style={{ margin: 0, fontSize: post.kind === 'text' ? 19 : 16.5, fontWeight: 700, cursor: onOpenPost ? 'pointer' : 'default' }}
          onClick={() => safeOpenPost(post.id)}
        >
          {post.title}
        </h3>
      )}

      {post.body && (
        <div
          style={{
            fontSize: post.kind === 'text' ? 14.5 : 14,
            lineHeight: 1.56,
            whiteSpace: 'pre-wrap',
            color: 'var(--text-primary)',
          }}
        >
          <VoxRichText text={post.body} knownUsers={knownUsers} onOpenTag={safeOpenTag} onOpenHandle={safeOpenHandle} />
        </div>
      )}

      {renderPosterBlock()}
      {renderImagesBlock()}
      {renderSocialAudioBlock()}

      {/* Publication citée / partagée */}
      {post.repostOf && (
        <div
          className="glass-card"
          onClick={() => safeOpenPost(post.repostOf!.id)}
          style={{ padding: 12, borderRadius: 14, cursor: 'pointer' }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#315BFF', marginBottom: 4 }}>
            @{post.repostOf.author?.handle} · {post.repostOf.title || 'Publication originale'}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{post.repostOf.body.slice(0, 200)}</div>
        </div>
      )}

      {/* Hashtags cliquables -> Vague (/tag/:nom) */}
      {post.hashtags.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {post.hashtags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => safeOpenTag(tag)}
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: '#315BFF',
                background: 'rgba(49, 91, 255, 0.09)',
                border: '1px solid rgba(49, 91, 255, 0.16)',
                padding: '2px 10px',
                borderRadius: 999,
              }}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Barre d'actions sociales + réaction rapide façon maquette */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingTop: 4,
          position: 'relative',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-secondary)' }}>
          <button
            className={`btn btn-ghost aime ${post.likedByMe ? 'actif' : ''}`}
            style={{ padding: '5px 9px', fontSize: 12.5, color: post.likedByMe ? '#E11D48' : 'var(--text-secondary)' }}
            onClick={handleLike}
          >
            <Heart
              size={15}
              color={post.likedByMe ? '#F43F5E' : 'currentColor'}
              fill={post.likedByMe ? '#F43F5E' : 'none'}
            />
            <span>{post.likesCount}</span>
          </button>

          <button
            className="btn btn-ghost"
            style={{ padding: '5px 9px', fontSize: 12.5, color: 'var(--text-secondary)' }}
            onClick={handleToggleComments}
            disabled={!post.allowComments}
            title={post.allowComments ? 'Commentaires' : 'Commentaires désactivés'}
          >
            <MessageCircle size={15} />
            <span>{post.commentsCount}</span>
          </button>

          <button
            className="btn btn-ghost"
            style={{ padding: '5px 9px', fontSize: 12.5, color: 'var(--text-secondary)' }}
            onClick={() => setShareOpen(true)}
          >
            <Share2 size={15} />
            <span>{post.sharesCount}</span>
          </button>

          <button
            className={`btn btn-ghost vox-bookmark-anim ${post.savedByMe ? 'actif' : ''}`}
            style={{ padding: '5px 8px', color: post.savedByMe ? '#315BFF' : 'var(--text-secondary)' }}
            onClick={() => {
              if (!token) return onRequireAuth();
              if (collections.length > 1) setSaveColOpen(true);
              else handleSave();
            }}
            title="Enregistrer dans vos favoris"
          >
            <Bookmark
              size={15}
              color={post.savedByMe ? '#315BFF' : 'currentColor'}
              fill={post.savedByMe ? '#315BFF' : 'none'}
            />
          </button>
        </div>

        {/* Capsule de réactions rapides + pilule 🔥 Woow!!! */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }}>
          {reactionPickerOpen && (
            <div
              className="vox-reaction-bar"
              style={{ position: 'absolute', bottom: 38, right: 0, zIndex: 25 }}
            >
              {['🔥', '😍', '😮', '🥰', '❤️'].map((emo) => (
                <button
                  key={emo}
                  type="button"
                  style={{ border: 'none', background: 'none', fontSize: 16, padding: '2px 4px', cursor: 'pointer' }}
                  onClick={async () => {
                    setReactionEmoji(emo);
                    setReactionPickerOpen(false);
                    if (!post.likedByMe) await handleLike();
                    onToast(`Réaction ${emo} ajoutée !`);
                  }}
                >
                  {emo}
                </button>
              ))}
              <button
                type="button"
                style={{
                  border: 'none',
                  background: '#14151A',
                  color: '#fff',
                  width: 20,
                  height: 20,
                  borderRadius: '50%',
                  fontSize: 11,
                  display: 'grid',
                  placeItems: 'center',
                }}
                onClick={() => setReactionPickerOpen(false)}
              >
                ✕
              </button>
            </div>
          )}

          <button
            type="button"
            className="vox-reaction-pill"
            onClick={() => setReactionPickerOpen((v) => !v)}
            style={{
              background: post.likedByMe ? '#FF6B81' : 'rgba(255, 255, 255, 0.85)',
              color: post.likedByMe ? '#FFFFFF' : '#E11D48',
              boxShadow: '0 4px 12px rgba(244, 63, 94, 0.16)',
            }}
            title="Réagir rapidement"
          >
            <span>{reactionEmoji}</span>
            <span>Woow!!!</span>
          </button>
        </div>
      </div>

      {/* Zone de commentaires */}
      {commentsOpen && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6 }}>
          <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 8 }}>
            <input
              className="select-input"
              style={{ flex: 1 }}
              placeholder={replyParentId ? 'Écrire une réponse…' : 'Ajouter un commentaire…'}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            {replyParentId && (
              <button type="button" className="btn" onClick={() => setReplyParentId(null)}>
                Annuler
              </button>
            )}
            <button className="btn btn-primary" type="submit">
              <Send size={14} />
            </button>
          </form>

          {comments.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#7C7D96' }}>Aucun commentaire pour le moment.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {comments.map((c) => renderComment(c))}
            </div>
          )}
        </div>
      )}

      {/* Modale Partage */}
      {shareOpen && (
        <div className="modal-backdrop" onClick={() => setShareOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Partager cette publication</h3>
              <button className="btn btn-icon btn-ghost" onClick={() => setShareOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button className="btn btn-primary" onClick={handleRepost}>
                <Repeat2 size={15} /> Partager sur mon fil VOX
              </button>
              <button className="btn" onClick={handleCopyLink}>
                <Link2 size={15} /> Copier le lien
              </button>
              <button className="btn" onClick={handleNativeShare}>
                <Share2 size={15} /> Partager vers une autre application
              </button>

              {conversations.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 12, color: '#A5A5B8', marginBottom: 6 }}>
                    Envoyer dans une conversation privée :
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 160, overflowY: 'auto' }}>
                    {conversations.map((conv) => (
                      <button
                        key={conv.id}
                        className="nav-item"
                        style={{ padding: '7px 10px' }}
                        onClick={() => handleSendInDm(conv.id)}
                      >
                        <VoxAvatar
                          name={conv.otherUser?.displayName ?? 'Membre'}
                          avatarPath={conv.otherUser?.avatarPath}
                          size={26}
                        />
                        <span>{conv.otherUser?.displayName ?? conv.title ?? 'Conversation'}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Choix de collection personnelle */}
      {saveColOpen && (
        <div className="modal-backdrop" onClick={() => setSaveColOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, fontSize: 16 }}>Enregistrer dans une collection</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {collections.map((col) => (
                <button key={col.id} className="btn" onClick={() => handleSave(col.id)}>
                  {col.name} ({col.itemsCount})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sentinelle : Signalement calme en 3 étapes */}
      {reportTarget && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setReportTarget(null);
            setReportStep(1);
          }}
        >
          <div className="modal-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>Sentinelle — Étape {reportStep} / 3</h3>
              <button
                className="btn btn-icon btn-ghost"
                onClick={() => {
                  setReportTarget(null);
                  setReportStep(1);
                }}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.1)', marginBottom: 14 }}>
              <div
                style={{
                  width: `${(reportStep / 3) * 100}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: '#20D9FF',
                  transition: 'width 0.22s ease',
                }}
              />
            </div>

            {reportStep === 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Quel est le motif principal ?</div>
                {[
                  'Contenu inapproprié ou offensant',
                  'Spam ou sollicitation commerciale',
                  'Harcèlement ou atteinte à une personne',
                  'Information trompeuse ou usurpation',
                ].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`btn ${reportCategory === cat ? 'btn-primary' : ''}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => setReportCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                  <button type="button" className="btn btn-primary" onClick={() => setReportStep(2)}>
                    Continuer
                  </button>
                </div>
              </div>
            )}

            {reportStep === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Précisez le contexte si nécessaire :
                </div>
                <textarea
                  className="select-input"
                  rows={3}
                  style={{ width: '100%' }}
                  placeholder="Détails facultatifs pour la modération…"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setReportStep(1)}>
                    Retour
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setReportStep(3)}>
                    Vérifier
                  </button>
                </div>
              </div>
            )}

            {reportStep === 3 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="glass-card" style={{ padding: 12, fontSize: 13 }}>
                  <div><strong>Motif :</strong> {reportCategory}</div>
                  {reportReason.trim() && <div style={{ marginTop: 4 }}><strong>Précisions :</strong> {reportReason}</div>}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <button type="button" className="btn" onClick={() => setReportStep(2)}>
                    Modifier
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={async () => {
                      if (!token) return;
                      const fullReason = reportReason.trim() ? `${reportCategory} — ${reportReason.trim()}` : reportCategory;
                      await client.voxCreateReport(token, reportTarget.type, reportTarget.id, fullReason);
                      setReportReason('');
                      setReportTarget(null);
                      setReportStep(1);
                      onToast('Signalement transmis à la modération VOX.');
                    }}
                  >
                    Confirmer l’envoi
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Visionneuse photo/poster plein cadre en couleurs naturelles */}
      {lightboxUrl && (
        <div className="modal-backdrop" onClick={() => setLightboxUrl(null)}>
          <img
            src={lightboxUrl}
            alt="Aperçu VOX"
            style={{
              maxWidth: '92vw',
              maxHeight: '90vh',
              borderRadius: 16,
              boxShadow: '0 24px 60px rgba(0,0,0,0.85)',
              filter: 'none',
            }}
          />
        </div>
      )}
    </article>
  );
};

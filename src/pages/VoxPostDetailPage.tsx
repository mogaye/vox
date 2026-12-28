import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Edit3,
  Heart,
  Link2,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Repeat2,
  Send,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { VoxCollection, VoxComment, VoxConversation, VoxPost, VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { formatDateRelative, formatDuration, getVoxMediaUrl } from '../utils/format';
import { buildVoxShareUrl } from '../utils/voxRouter';
import { VoxAvatar } from '../components/VoxGraphics';
import { VoxRichText } from '../components/VoxRichText';

interface VoxPostDetailPageProps {
  postId: string;
  currentUser: VoxUser | null;
  token: string | null;
  webUrl: string | null;
  socialAudioActiveId: string | null;
  socialAudioPlaying: boolean;
  socialAudioTime: number;
  socialAudioDuration: number;
  collections: VoxCollection[];
  conversations: VoxConversation[];
  onToggleSocialAudio: (post: VoxPost) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenHandle: (handle: string) => void;
  onOpenTag: (tag: string) => void;
  onOpenPost: (postId: string) => void;
  onEditPost: (post: VoxPost) => void;
  onRequireAuth: () => void;
  onBack: () => void;
  onPostMutated: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const VoxPostDetailPage: React.FC<VoxPostDetailPageProps> = ({
  postId,
  currentUser,
  token,
  webUrl,
  socialAudioActiveId,
  socialAudioPlaying,
  socialAudioTime,
  socialAudioDuration,
  onToggleSocialAudio,
  onOpenAuthor,
  onOpenHandle,
  onOpenTag,
  onEditPost,
  onRequireAuth,
  onBack,
  onPostMutated,
  onToast,
}) => {
  const client = getVoxClient();
  const [post, setPost] = useState<VoxPost | null>(null);
  const [comments, setComments] = useState<VoxComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [replyParentId, setReplyParentId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, c] = await Promise.all([
        client.voxGetPost(token, postId),
        client.voxListComments(token, postId).catch(() => []),
      ]);
      setPost(p);
      setComments(c);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [postId, token]);

  if (loading) {
    return (
      <div className="vox-page-enter" style={{ maxWidth: 960, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="vox-skeleton" style={{ height: 36, width: 120 }} />
        <div className="vox-skeleton" style={{ height: 340, width: '100%' }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card" style={{ maxWidth: 580, margin: '30px auto', padding: 32, textAlign: 'center' }}>
        <h2>Impossible de charger la publication</h2>
        <p style={{ color: 'var(--text-secondary)' }}>{error}</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14 }}>
          <button className="btn btn-primary" onClick={load}>
            <RefreshCw size={14} /> Réessayer
          </button>
          <button className="btn" onClick={onBack}>
            Retour
          </button>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="glass-card" style={{ maxWidth: 580, margin: '30px auto', padding: 34, textAlign: 'center' }}>
        <h2>Publication supprimée ou inaccessible</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          Ce contenu a été supprimé, modéré ou sa visibilité est limitée à ses abonnés.
        </p>
        <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={onBack}>
          <ArrowLeft size={14} /> Retour au fil VOX
        </button>
      </div>
    );
  }

  const isPlayingThis = socialAudioActiveId === post.id && socialAudioPlaying;
  const hasVisualMedia = Boolean(post.media.poster?.path || (post.media.images && post.media.images.length > 0));
  const shareUrl = buildVoxShareUrl(webUrl, { page: 'vox_post', postId: post.id });

  const renderComment = (c: VoxComment, isReply = false) => (
    <div
      key={c.id}
      style={{
        marginLeft: isReply ? 22 : 0,
        padding: '9px 11px',
        borderRadius: 12,
        background: 'rgba(255,255,255,0.04)',
        borderLeft: isReply ? '2px solid rgba(32,217,255,0.4)' : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          onClick={() => c.author && onOpenAuthor(c.author.id)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', padding: 0 }}
        >
          <VoxAvatar name={c.author?.displayName ?? 'VOX'} avatarPath={c.author?.avatarPath} size={24} />
          <span style={{ fontWeight: 700, fontSize: 12.5 }}>{c.author?.displayName ?? 'Membre'}</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            @{c.author?.handle} · {formatDateRelative(c.createdAt)}
          </span>
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '2px 6px', fontSize: 11.5 }}
            onClick={async () => {
              if (!token) return onRequireAuth();
              await client.voxToggleCommentLike(token, c.id);
              await load();
            }}
          >
            <Heart size={12} color={c.likedByMe ? '#B44AFF' : '#A5A5B8'} fill={c.likedByMe ? '#B44AFF' : 'none'} />
            {c.likesCount > 0 && <span>{c.likesCount}</span>}
          </button>
          {!isReply && (
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '2px 6px', fontSize: 11 }}
              onClick={() => setReplyParentId(c.id)}
            >
              Répondre
            </button>
          )}
          {(currentUser?.id === c.authorId || currentUser?.role === 'admin') && (
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: 3 }}
              onClick={async () => {
                if (!token) return;
                await client.voxDeleteComment(token, c.id);
                await load();
                await onPostMutated();
              }}
              title="Supprimer"
            >
              <Trash2 size={12} color="#fb7185" />
            </button>
          )}
        </div>
      </div>
      <div style={{ fontSize: 13, marginTop: 4, whiteSpace: 'pre-wrap' }}>
        <VoxRichText text={c.body} onOpenTag={onOpenTag} onOpenHandle={onOpenHandle} />
      </div>
      {c.replies && c.replies.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
          {c.replies.map((r) => renderComment(r, true))}
        </div>
      )}
    </div>
  );

  return (
    <div className="vox-page-enter" style={{ maxWidth: hasVisualMedia ? 1040 : 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="btn" onClick={onBack}>
          <ArrowLeft size={14} /> Retour
        </button>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareUrl);
                onToast(`Lien copié : ${shareUrl}`);
              } catch {
                onToast(shareUrl);
              }
            }}
          >
            <Link2 size={14} /> Copier le lien (/p/{post.id.slice(0, 8)}…)
          </button>

          {currentUser?.id === post.authorId && (
            <button type="button" className="btn" onClick={() => onEditPost(post)}>
              <Edit3 size={14} /> Modifier
            </button>
          )}

          {(currentUser?.id === post.authorId || currentUser?.role === 'admin') && (
            <button
              type="button"
              className="btn"
              style={{ borderColor: 'rgba(251,113,133,0.45)', color: '#fda4af' }}
              onClick={async () => {
                if (!token) return;
                await client.voxDeletePost(token, post.id);
                onToast('Publication supprimée.');
                await onPostMutated();
                onBack();
              }}
            >
              <Trash2 size={14} /> Supprimer
            </button>
          )}
        </div>
      </div>

      {/* Design Loupe : Média à gauche, détails & commentaires à droite sur PC */}
      <div
        className="glass-card"
        style={{
          padding: 20,
          display: 'grid',
          gridTemplateColumns: hasVisualMedia ? 'repeat(auto-fit, minmax(310px, 1fr))' : '1fr',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {hasVisualMedia && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {post.media.poster?.path && (
              <div className="vox-poster-frame">
                <img src={getVoxMediaUrl(post.media.poster.path) ?? ''} alt={post.title || 'Affiche VOX'} className="vox-natural-media" />
              </div>
            )}
            {(post.media.images ?? []).map((img) => (
              <div key={img.id} style={{ borderRadius: 14, overflow: 'hidden', background: '#05050A' }}>
                <img src={getVoxMediaUrl(img.path) ?? ''} alt={img.caption || 'Photo VOX'} className="vox-natural-media" />
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {post.author && (
            <button
              type="button"
              onClick={() => onOpenAuthor(post.author!.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, textAlign: 'left' }}
            >
              <VoxAvatar name={post.author.displayName} avatarPath={post.author.avatarPath} size={42} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{post.author.displayName}</div>
                <div style={{ fontSize: 12.5, color: '#20D9FF' }}>
                  @{post.author.handle} · {formatDateRelative(post.createdAt)}
                </div>
              </div>
            </button>
          )}

          {post.title && <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>{post.title}</h1>}
          {post.body && (
            <div style={{ fontSize: 14.5, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
              <VoxRichText text={post.body} onOpenTag={onOpenTag} onOpenHandle={onOpenHandle} />
            </div>
          )}

          {post.media.audio?.path && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 14,
                background: 'rgba(5,5,10,0.45)',
                border: '1px solid rgba(32,217,255,0.28)',
              }}
            >
              <button
                type="button"
                className="btn btn-primary btn-icon"
                onClick={() => onToggleSocialAudio(post)}
              >
                {isPlayingThis ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 1 }} />}
              </button>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{post.media.audio.title}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  <Volume2 size={11} style={{ verticalAlign: 'middle' }} />{' '}
                  {formatDuration(isPlayingThis ? socialAudioTime : 0)} /{' '}
                  {formatDuration(socialAudioDuration || post.media.audio.durationSec || 0)}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
            <button
              type="button"
              className={`btn aime ${post.likedByMe ? 'actif' : ''}`}
              onClick={async () => {
                if (!token) return onRequireAuth();
                await client.voxToggleLike(token, post.id);
                await load();
                await onPostMutated();
              }}
            >
              <Heart size={15} color={post.likedByMe ? '#B44AFF' : undefined} fill={post.likedByMe ? '#B44AFF' : 'none'} />
              {post.likesCount}
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                if (!token) return onRequireAuth();
                await client.voxCreatePost(token, {
                  kind: 'text',
                  status: 'published',
                  visibility: 'public',
                  body: post.title ? `Partagé : ${post.title}` : 'Partagé sur VOX',
                  repostOfId: post.id,
                  media: {},
                });
                onToast('Publication partagée sur votre fil.');
                await load();
                await onPostMutated();
              }}
            >
              <Repeat2 size={15} /> {post.sharesCount}
            </button>
            <button
              type="button"
              className={`btn vox-bookmark-anim ${post.savedByMe ? 'actif' : ''}`}
              onClick={async () => {
                if (!token) return onRequireAuth();
                await client.voxToggleSavePost(token, post.id);
                await load();
                await onPostMutated();
              }}
            >
              <Bookmark size={15} color={post.savedByMe ? '#20D9FF' : undefined} fill={post.savedByMe ? '#20D9FF' : 'none'} />
              Enregistrer
            </button>
          </div>

          {/* Commentaires complets */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: '6px 0 0', fontSize: 15, display: 'flex', alignItems: 'center', gap: 7 }}>
              <MessageCircle size={15} color="#20D9FF" /> Commentaires ({comments.length})
            </h3>
            {post.allowComments && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!token) return onRequireAuth();
                  if (!commentText.trim()) return;
                  await client.voxAddComment(token, post.id, commentText, replyParentId);
                  setCommentText('');
                  setReplyParentId(null);
                  await load();
                  await onPostMutated();
                }}
                style={{ display: 'flex', gap: 8 }}
              >
                <input
                  className="select-input"
                  style={{ flex: 1 }}
                  placeholder={replyParentId ? 'Répondre au commentaire…' : 'Écrire un commentaire…'}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
                {replyParentId && (
                  <button type="button" className="btn" onClick={() => setReplyParentId(null)}>
                    Annuler
                  </button>
                )}
                <button type="submit" className="btn btn-primary" disabled={!commentText.trim()}>
                  <Send size={14} />
                </button>
              </form>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {comments.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Aucun commentaire pour le moment.</div>
              ) : (
                comments.map((c) => renderComment(c))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

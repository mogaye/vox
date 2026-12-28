import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Ban,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import type { VoxConversation, VoxMessage, VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { formatDateRelative, getVoxMediaUrl } from '../utils/format';
import { VoxAvatar, VoxEmptyIllustration } from '../components/VoxGraphics';
import { PosterStudio } from '../components/PosterStudio';

interface VoxMessagesPageProps {
  currentUser: VoxUser | null;
  token: string | null;
  initialConversationId?: string | null;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export const VoxMessagesPage: React.FC<VoxMessagesPageProps> = ({
  currentUser,
  token,
  initialConversationId = null,
  onRequireAuth,
  onToast,
}) => {
  const client = getVoxClient();
  const [conversations, setConversations] = useState<VoxConversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<VoxMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [msgText, setMsgText] = useState('');
  const [showNewDm, setShowNewDm] = useState(false);
  const [allUsers, setAllUsers] = useState<VoxUser[]>([]);
  const [showPosterAttach, setShowPosterAttach] = useState(false);

  const imgFileRef = useRef<HTMLInputElement | null>(null);

  const loadConversations = async () => {
    if (!token) return;
    const list = await client.voxListConversations(token, showArchived);
    setConversations(list);
    if (!selectedConvId && list.length > 0) {
      setSelectedConvId(list[0].id);
    }
  };

  const loadMessages = async () => {
    if (!token || !selectedConvId) {
      setMessages([]);
      return;
    }
    const list = await client.voxListMessages(token, selectedConvId);
    setMessages(list);
  };

  useEffect(() => {
    if (initialConversationId) setSelectedConvId(initialConversationId);
  }, [initialConversationId]);

  useEffect(() => {
    loadConversations();
  }, [token, showArchived]);

  useEffect(() => {
    loadMessages();
  }, [selectedConvId, token]);

  if (!currentUser || !token) {
    return (
      <div className="vox-feed-column">
        <div className="glass-card" style={{ padding: 42, textAlign: 'center' }}>
          <VoxEmptyIllustration label="Connectez-vous pour accéder à votre messagerie privée VOX." />
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={onRequireAuth}>
            Connexion / Créer un compte
          </button>
        </div>
      </div>
    );
  }

  const activeConv = conversations.find((c) => c.id === selectedConvId) ?? null;
  const visibleConvs = searchQuery.trim()
    ? conversations.filter((c) => {
        const q = searchQuery.toLowerCase();
        return (
          (c.otherUser?.displayName ?? '').toLowerCase().includes(q) ||
          (c.otherUser?.handle ?? '').toLowerCase().includes(q) ||
          (c.lastMessage?.body ?? '').toLowerCase().includes(q)
        );
      })
    : conversations;

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !msgText.trim()) return;
    try {
      await client.voxSendMessage(token, selectedConvId, { body: msgText });
      setMsgText('');
      await Promise.all([loadMessages(), loadConversations()]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Envoi impossible');
    }
  };

  const handleAttachImage = async (file: File | undefined) => {
    if (!file || !selectedConvId) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const rel = await client.voxUploadBase64(token, String(reader.result), 'jpg', 'dm-media');
      await client.voxSendMessage(token, selectedConvId, {
        body: msgText.trim() || 'Image partagée',
        attachmentType: 'image',
        attachmentPath: rel,
      });
      setMsgText('');
      await Promise.all([loadMessages(), loadConversations()]);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 9 }}>
            <MessageSquare size={21} color="#20D9FF" /> Messagerie privée VOX
          </h1>
          <div style={{ fontSize: 12.5, color: '#A5A5B8' }}>
            Conversations individuelles chiffrées en base locale — prêt pour les discussions de groupe.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={`btn ${showArchived ? 'btn-primary' : ''}`}
            onClick={() => setShowArchived((v) => !v)}
          >
            <Archive size={14} /> {showArchived ? 'Masquer archivées' : 'Archivées'}
          </button>
          <button
            className="btn btn-primary"
            onClick={async () => {
              const u = await client.voxListUsers(token, '');
              setAllUsers(u.filter((x) => x.id !== currentUser.id));
              setShowNewDm(true);
            }}
          >
            <Plus size={14} /> Nouvelle conversation
          </button>
        </div>
      </div>

      <div className="vox-messages-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 0.9fr) 1.6fr', gap: 14, minHeight: 490 }}>
        {/* Liste des conversations */}
        <div className="glass-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} color="#A5A5B8" style={{ position: 'absolute', left: 10 }} />
            <input
              className="select-input"
              style={{ width: '100%', paddingLeft: 30 }}
              placeholder="Rechercher…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
            {visibleConvs.length === 0 ? (
              <div style={{ color: '#7C7D96', fontSize: 12.5, textAlign: 'center', marginTop: 28 }}>
                Aucune conversation pour le moment.
              </div>
            ) : (
              visibleConvs.map((c) => (
                <button
                  key={c.id}
                  className={`nav-item ${selectedConvId === c.id ? 'active' : ''}`}
                  onClick={() => setSelectedConvId(c.id)}
                >
                  <VoxAvatar
                    name={c.otherUser?.displayName ?? 'Membre'}
                    avatarPath={c.otherUser?.avatarPath}
                    size={34}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {c.otherUser?.displayName ?? c.title ?? 'Conversation'}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#7C7D96', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.lastMessage?.body || 'Démarrer la discussion'}
                    </div>
                  </div>
                  {c.unreadCount > 0 && <span className="nav-badge">{c.unreadCount}</span>}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Fil de messages */}
        <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!activeConv ? (
            <div style={{ margin: 'auto', textAlign: 'center' }}>
              <VoxEmptyIllustration label="Sélectionnez ou démarrez une conversation privée." />
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <VoxAvatar
                    name={activeConv.otherUser?.displayName ?? 'Membre'}
                    avatarPath={activeConv.otherUser?.avatarPath}
                    size={36}
                  />
                  <div>
                    <div style={{ fontWeight: 700 }}>{activeConv.otherUser?.displayName}</div>
                    <div style={{ fontSize: 11.5, color: '#20D9FF' }}>@{activeConv.otherUser?.handle}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn"
                    style={{ padding: '5px 10px', fontSize: 12 }}
                    onClick={async () => {
                      await client.voxToggleArchiveConversation(token, activeConv.id);
                      await loadConversations();
                      onToast(activeConv.archived ? 'Conversation désarchivée.' : 'Conversation archivée.');
                    }}
                  >
                    <Archive size={13} /> {activeConv.archived ? 'Désarchiver' : 'Archiver'}
                  </button>
                  {activeConv.otherUser && (
                    <button
                      className="btn"
                      style={{ padding: '5px 10px', fontSize: 12, color: activeConv.isBlocked ? '#20D9FF' : '#fb7185' }}
                      onClick={async () => {
                        const blocked = await client.voxToggleBlockUser(token, activeConv.otherUser!.id);
                        await loadConversations();
                        onToast(blocked ? 'Utilisateur bloqué.' : 'Utilisateur débloqué.');
                      }}
                    >
                      <Ban size={13} /> {activeConv.isBlocked ? 'Débloquer' : 'Bloquer'}
                    </button>
                  )}
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 340 }}>
                {messages.map((m) => {
                  const mine = m.senderId === currentUser.id;
                  const attUrl = m.attachmentPath ? getVoxMediaUrl(m.attachmentPath) : null;
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: mine ? 'flex-end' : 'flex-start',
                        maxWidth: '75%',
                        padding: '9px 13px',
                        borderRadius: 14,
                        background: mine
                          ? 'linear-gradient(135deg, #852BFF, #315BFF)'
                          : 'rgba(255,255,255,0.07)',
                      }}
                    >
                      {attUrl && (m.attachmentType === 'image' || m.attachmentType === 'poster') && (
                        <img
                          src={attUrl}
                          alt="Pièce jointe"
                          className="vox-natural-media"
                          style={{ borderRadius: 10, maxHeight: 220, marginBottom: 6 }}
                        />
                      )}
                      {m.sharedPost && (
                        <div style={{ fontSize: 12, background: 'rgba(5,5,10,0.38)', padding: 8, borderRadius: 9, marginBottom: 6 }}>
                          <strong>Publication VOX :</strong> {m.sharedPost.title || m.sharedPost.body.slice(0, 90)}
                        </div>
                      )}
                      {m.body && <div style={{ fontSize: 13.5 }}>{m.body}</div>}
                      <div style={{ fontSize: 10.5, opacity: 0.72, marginTop: 3, textAlign: 'right' }}>
                        {formatDateRelative(m.createdAt)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendText} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => imgFileRef.current?.click()}
                  title="Envoyer une image"
                >
                  <ImageIcon size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => setShowPosterAttach(true)}
                  title="Créer et envoyer un poster"
                >
                  <Sparkles size={15} color="#20D9FF" />
                </button>
                <input
                  ref={imgFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handleAttachImage(e.target.files?.[0])}
                />
                <input
                  className="select-input"
                  style={{ flex: 1 }}
                  placeholder="Écrire un message privé…"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                />
                <button className="btn btn-primary" type="submit">
                  <Send size={14} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {showNewDm && (
        <div className="modal-backdrop" onClick={() => setShowNewDm(false)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Démarrer une conversation</h3>
            {allUsers.length === 0 ? (
              <div style={{ color: '#A5A5B8', fontSize: 13 }}>
                Aucun autre utilisateur inscrit pour le moment.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
                {allUsers.map((u) => (
                  <button
                    key={u.id}
                    className="nav-item"
                    onClick={async () => {
                      const conv = await client.voxGetOrCreateDirectConversation(token, u.id);
                      setShowNewDm(false);
                      await loadConversations();
                      setSelectedConvId(conv.id);
                    }}
                  >
                    <VoxAvatar name={u.displayName} avatarPath={u.avatarPath} size={32} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{u.displayName}</div>
                      <div style={{ fontSize: 11.5, color: '#20D9FF' }}>@{u.handle}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showPosterAttach && selectedConvId && (
        <PosterStudio
          onConfirm={async (dataUrl) => {
            const rel = await client.voxUploadBase64(token, dataUrl, 'png', 'dm-posters');
            await client.voxSendMessage(token, selectedConvId, {
              body: 'Affiche partagée',
              attachmentType: 'poster',
              attachmentPath: rel,
            });
            setShowPosterAttach(false);
            await Promise.all([loadMessages(), loadConversations()]);
          }}
          onCancel={() => setShowPosterAttach(false)}
        />
      )}
    </div>
  );
};

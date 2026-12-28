import React from 'react';
import { Bell, CheckCheck, Heart, MessageCircle, Repeat2, Sparkles, UserPlus } from 'lucide-react';
import type { VoxNotification, VoxUser } from '../types/vox';
import { formatDateRelative } from '../utils/format';
import { VoxAvatar, VoxEmptyIllustration } from '../components/VoxGraphics';

interface VoxNotificationsPageProps {
  currentUser: VoxUser | null;
  notifications: VoxNotification[];
  onMarkAllRead: () => Promise<void>;
  onMarkOneRead: (id: string) => Promise<void>;
  onOpenActor: (userId: string) => void;
  onOpenPost?: (postId: string) => void;
  onOpenMessages: (convId?: string | null) => void;
  onRequireAuth: () => void;
}

const NOTIF_ICON: Record<VoxNotification['type'], React.ReactNode> = {
  follow: <UserPlus size={15} color="#20D9FF" />,
  like: <Heart size={15} color="#B44AFF" fill="#B44AFF" />,
  comment: <MessageCircle size={15} color="#315BFF" />,
  reply: <MessageCircle size={15} color="#20D9FF" />,
  mention: <Sparkles size={15} color="#B44AFF" />,
  message: <MessageCircle size={15} color="#20D9FF" />,
  share: <Repeat2 size={15} color="#34d399" />,
  new_post: <Sparkles size={15} color="#852BFF" />,
};

const NOTIF_TEXT: Record<VoxNotification['type'], string> = {
  follow: 's’est abonné(e) à vous',
  like: 'a aimé votre publication',
  comment: 'a commenté votre publication',
  reply: 'a répondu à votre commentaire',
  mention: 'vous a mentionné(e)',
  message: 'vous a envoyé un message privé',
  share: 'a partagé votre publication',
  new_post: 'a publié du nouveau contenu',
};

export const VoxNotificationsPage: React.FC<VoxNotificationsPageProps> = ({
  currentUser,
  notifications,
  onMarkAllRead,
  onMarkOneRead,
  onOpenActor,
  onOpenPost,
  onOpenMessages,
  onRequireAuth,
}) => {
  const [notifFilter, setNotifFilter] = React.useState<'all' | 'unread' | 'social' | 'follows'>('all');

  if (!currentUser) {
    return (
      <div className="vox-feed-column">
        <div className="glass-card" style={{ padding: 42, textAlign: 'center' }}>
          <VoxEmptyIllustration label="Connectez-vous pour consulter vos notifications VOX." />
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={onRequireAuth}>
            Connexion / Créer un compte
          </button>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filteredNotifs = notifications.filter((n) => {
    if (notifFilter === 'unread') return !n.isRead;
    if (notifFilter === 'follows') return n.type === 'follow';
    if (notifFilter === 'social') return n.type === 'like' || n.type === 'comment' || n.type === 'reply' || n.type === 'mention' || n.type === 'share';
    return true;
  });

  return (
    <div className="vox-feed-column vox-page-enter">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 9 }}>
            <Bell size={21} color="#20D9FF" /> Carillon · Notifications
          </h1>
          <div style={{ fontSize: 13, color: '#A5A5B8' }}>
            {unreadCount} notification{unreadCount > 1 ? 's' : ''} non lue{unreadCount > 1 ? 's' : ''}
          </div>
        </div>
        {unreadCount > 0 && (
          <button className="btn" onClick={onMarkAllRead}>
            <CheckCheck size={14} color="#20D9FF" /> Tout marquer comme lu
          </button>
        )}
      </div>

      <div className="vox-tabs-bar">
        {[
          { id: 'all', label: `Toutes (${notifications.length})` },
          { id: 'unread', label: `Non lues (${unreadCount})` },
          { id: 'social', label: 'Interactions & Mentions' },
          { id: 'follows', label: 'Abonnés' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            className={`vox-tab ${notifFilter === f.id ? 'active' : ''}`}
            onClick={() => setNotifFilter(f.id as typeof notifFilter)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredNotifs.length === 0 ? (
        <div className="glass-card" style={{ padding: 38, textAlign: 'center' }}>
          <VoxEmptyIllustration label="Aucune notification dans ce filtre." />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filteredNotifs.map((n) => (
            <div
              key={n.id}
              className="glass-card"
              onClick={async () => {
                if (!n.isRead) await onMarkOneRead(n.id);
                if (n.type === 'message') onOpenMessages(n.conversationId);
                else if (n.postId && onOpenPost) onOpenPost(n.postId);
                else if (n.actorId) onOpenActor(n.actorId);
              }}
              style={{
                padding: '12px 15px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                borderColor: !n.isRead ? 'rgba(32, 217, 255, 0.45)' : undefined,
                background: !n.isRead ? 'rgba(32, 217, 255, 0.08)' : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                {NOTIF_ICON[n.type]}
                <VoxAvatar
                  name={n.actor?.displayName ?? 'VOX'}
                  avatarPath={n.actor?.avatarPath}
                  size={34}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5 }}>
                    <strong>{n.actor?.displayName ?? 'Membre'}</strong> {NOTIF_TEXT[n.type]}
                  </div>
                  {n.previewText && (
                    <div style={{ fontSize: 12, color: '#A5A5B8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {n.previewText}
                    </div>
                  )}
                </div>
              </div>
              <span style={{ fontSize: 11.5, color: '#7C7D96', flexShrink: 0 }}>
                {formatDateRelative(n.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

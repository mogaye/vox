import React from 'react';
import {
  Compass,
  Home,
  MessageCircle,
  Plus,
  User,
} from 'lucide-react';
import type { AppPage } from '../types/audio';
import type { VoxUser } from '../types/vox';
import { VoxAvatar } from './VoxGraphics';

interface MobileBottomNavProps {
  activePage: AppPage;
  hidden: boolean;
  currentUser: VoxUser | null;
  unreadMessages: number;
  onNavigate: (page: AppPage) => void;
  onOpenComposer: () => void;
  onOpenAuth: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activePage,
  hidden,
  currentUser,
  unreadMessages,
  onNavigate,
  onOpenComposer,
  onOpenAuth,
}) => {
  const isHome = activePage === 'vox_feed' || activePage === 'vox_vitrine';
  const isExplore = activePage === 'vox_discover' || activePage === 'vox_search' || activePage === 'vox_tag';
  const isMessages = activePage === 'vox_messages';
  const isProfile = activePage === 'vox_profile' || activePage === 'vox_collections' || activePage === 'vox_stats';

  return (
    <nav
      className={`vox-m-dock ${hidden ? 'nav-hidden-down' : ''}`}
      aria-label="Navigation mobile VOX"
    >
      <button
        type="button"
        className={`vox-m-dock-item ${isHome ? 'active' : ''}`}
        onClick={() => onNavigate('vox_feed')}
        aria-label="Accueil"
        aria-current={isHome ? 'page' : undefined}
      >
        <span className="vox-m-dock-icon">
          <Home size={22} strokeWidth={isHome ? 2.4 : 1.9} />
        </span>
        <span className="vox-m-dock-label">Accueil</span>
      </button>

      <button
        type="button"
        className={`vox-m-dock-item ${isExplore ? 'active' : ''}`}
        onClick={() => onNavigate('vox_discover')}
        aria-label="Explorer"
        aria-current={isExplore ? 'page' : undefined}
      >
        <span className="vox-m-dock-icon">
          <Compass size={22} strokeWidth={isExplore ? 2.4 : 1.9} />
        </span>
        <span className="vox-m-dock-label">Explorer</span>
      </button>

      <button
        type="button"
        className="vox-m-dock-fab"
        onClick={onOpenComposer}
        aria-label="Publier sur VOX"
        title="Publier sur VOX"
      >
        <Plus size={26} strokeWidth={2.5} />
      </button>

      <button
        type="button"
        className={`vox-m-dock-item ${isMessages ? 'active' : ''}`}
        onClick={() => onNavigate('vox_messages')}
        aria-label="Messages"
        aria-current={isMessages ? 'page' : undefined}
      >
        <span className="vox-m-dock-icon">
          <MessageCircle size={22} strokeWidth={isMessages ? 2.4 : 1.9} />
          {unreadMessages > 0 && (
            <span className="vox-m-dock-badge">
              {unreadMessages > 9 ? '9+' : unreadMessages}
            </span>
          )}
        </span>
        <span className="vox-m-dock-label">Messages</span>
      </button>

      <button
        type="button"
        className={`vox-m-dock-item ${isProfile ? 'active' : ''}`}
        onClick={() => (currentUser ? onNavigate('vox_profile') : onOpenAuth())}
        aria-label={currentUser ? 'Mon profil' : 'Connexion'}
        aria-current={isProfile ? 'page' : undefined}
      >
        <span className={`vox-m-dock-icon ${isProfile && currentUser ? 'vox-m-avatar-ring' : ''}`}>
          {currentUser ? (
            <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={25} />
          ) : (
            <User size={22} strokeWidth={isProfile ? 2.4 : 1.9} />
          )}
        </span>
        <span className="vox-m-dock-label">{currentUser ? 'Profil' : 'Compte'}</span>
      </button>
    </nav>
  );
};

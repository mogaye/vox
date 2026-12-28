import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Home,
  MessageCircle,
  Plus,
  Users,
} from 'lucide-react';
import type { AppPage } from '../types/audio';

interface MobileBottomNavProps {
  activePage: AppPage;
  hidden: boolean;
  expanded: boolean;
  unreadMessages: number;
  onToggleExpand: () => void;
  onNavigate: (page: AppPage) => void;
  onOpenComposer: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activePage,
  hidden,
  expanded,
  unreadMessages,
  onToggleExpand,
  onNavigate,
  onOpenComposer,
}) => {
  const isHome = activePage === 'vox_feed' || activePage === 'vox_vitrine';
  const isFriends = activePage === 'vox_friends' || activePage === 'vox_groups' || activePage === 'vox_pages';
  const isExplore = activePage === 'vox_discover' || activePage === 'vox_search' || activePage === 'vox_tag';
  const isMessages = activePage === 'vox_messages';

  // État replié : petite icône discrète tout en bas au centre qui déplie la barre au toucher
  if (!expanded) {
    return (
      <div className={`resono-m-dock-handle-wrap ${hidden ? 'handle-hidden' : ''}`}>
        <button
          type="button"
          className="resono-m-dock-handle"
          onClick={onToggleExpand}
          aria-label="Déplier la barre de navigation"
          title="Déplier la navigation"
        >
          <ChevronUp size={18} strokeWidth={2.5} />
          {unreadMessages > 0 && <span className="vox-m-dot-badge" aria-hidden="true" />}
        </button>
      </div>
    );
  }

  return (
    <div className={`resono-m-dock-expanded-wrap ${hidden ? 'nav-hidden-down' : ''}`}>
      <button
        type="button"
        className="resono-m-dock-collapse-tab"
        onClick={onToggleExpand}
        aria-label="Replier la barre de navigation"
        title="Replier"
      >
        <ChevronDown size={16} strokeWidth={2.5} />
      </button>

      <nav className="vox-m-dock resono-m-dock-open" aria-label="Navigation mobile RESONO">
        <button
          type="button"
          className={`vox-m-dock-item ${isHome ? 'active' : ''}`}
          onClick={() => onNavigate('vox_feed')}
          aria-label="Accueil"
          aria-current={isHome ? 'page' : undefined}
        >
          <span className="vox-m-dock-icon">
            <Home size={21} strokeWidth={isHome ? 2.4 : 1.9} />
          </span>
          <span className="vox-m-dock-label">Accueil</span>
        </button>

        <button
          type="button"
          className={`vox-m-dock-item ${isFriends ? 'active' : ''}`}
          onClick={() => onNavigate('vox_friends')}
          aria-label="Amis"
          aria-current={isFriends ? 'page' : undefined}
        >
          <span className="vox-m-dock-icon">
            <Users size={21} strokeWidth={isFriends ? 2.4 : 1.9} />
          </span>
          <span className="vox-m-dock-label">Amis</span>
        </button>

        <button
          type="button"
          className="vox-m-dock-fab"
          onClick={onOpenComposer}
          aria-label="Publier"
          title="Publier"
        >
          <Plus size={25} strokeWidth={2.5} />
        </button>

        <button
          type="button"
          className={`vox-m-dock-item ${isExplore ? 'active' : ''}`}
          onClick={() => onNavigate('vox_discover')}
          aria-label="Explorer"
          aria-current={isExplore ? 'page' : undefined}
        >
          <span className="vox-m-dock-icon">
            <Compass size={21} strokeWidth={isExplore ? 2.4 : 1.9} />
          </span>
          <span className="vox-m-dock-label">Explorer</span>
        </button>

        <button
          type="button"
          className={`vox-m-dock-item ${isMessages ? 'active' : ''}`}
          onClick={() => onNavigate('vox_messages')}
          aria-label="Messages"
          aria-current={isMessages ? 'page' : undefined}
        >
          <span className="vox-m-dock-icon">
            <MessageCircle size={21} strokeWidth={isMessages ? 2.4 : 1.9} />
            {unreadMessages > 0 && (
              <span className="vox-m-dock-badge">{unreadMessages > 9 ? '9+' : unreadMessages}</span>
            )}
          </span>
          <span className="vox-m-dock-label">Messages</span>
        </button>
      </nav>
    </div>
  );
};

import React from 'react';
import {
  ChevronLeft,
  Menu,
  UserX,
} from 'lucide-react';
import type { AppPage } from '../types/audio';
import type { VoxUser } from '../types/vox';
import { VoxAvatar } from './VoxGraphics';
import { ResonoMonogram } from './ResonoLogo';

interface MobileHeaderProps {
  activePage: AppPage;
  isLocalSection: boolean;
  canGoBack: boolean;
  currentUser: VoxUser | null;
  uiTheme: 'dark' | 'light';
  unreadNotifications: number;
  unreadMessages?: number;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  onSearchSubmit?: (val: string) => void;
  onBack: () => void;
  onNavigate: (page: AppPage) => void;
  onToggleTheme?: () => void;
  onOpenAuth: () => void;
  onOpenMenu: () => void;
}

const PAGE_TITLES: Partial<Record<AppPage, string>> = {
  vox_discover: 'Explorer',
  vox_search: 'Recherche',
  vox_tag: 'Sujet',
  vox_post: 'Publication',
  vox_messages: 'Messages',
  vox_notifications: 'Notifications',
  vox_profile: 'Profil',
  vox_collections: 'Enregistrés',
  vox_stats: 'Statistiques',
  vox_admin: 'Modération',
  vox_friends: 'Amis',
  vox_groups: 'Groupes',
  vox_pages: 'Pages',
  vox_legal: 'Mentions légales',
  vox_help: 'Aide',
  vox_not_found: 'Introuvable',
  settings: 'Paramètres',
  home: 'Mode musique',
  all: 'Bibliothèque audio',
  playlists: 'Playlists',
  categories: 'Catégories',
  favorites: 'Favoris',
  recent: 'Récents',
  history: 'Historique',
  transcriptions: 'Transcriptions',
  folders: 'Dossiers',
  storage: 'Stockage',
  radio_home: 'RESONO Radio',
  radio_explore: 'Explorer Radio',
  radio_favorites: 'Radios favorites',
  radio_history: 'Historique radio',
  radio_playlists: 'Listes radio',
  radio_submit: 'Proposer une radio',
  radio_premium: 'Free & Premium',
  radio_admin: 'Admin Radio',
};

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  activePage,
  isLocalSection,
  canGoBack,
  currentUser,
  uiTheme,
  unreadNotifications,
  unreadMessages = 0,
  onBack,
  onNavigate,
  onOpenAuth,
  onOpenMenu,
}) => {
  const isFeed = activePage === 'vox_feed' || activePage === 'vox_vitrine';
  const totalAlerts = unreadNotifications + unreadMessages;

  if (isFeed) {
    return (
      <header className="vox-m-header resono-m-clean-header" aria-label="En-tête mobile RESONO">
        {/* Gauche : menu trois traits */}
        <button
          type="button"
          className="resono-m-menu-btn"
          onClick={onOpenMenu}
          aria-label="Ouvrir le menu RESONO"
          title="Menu"
        >
          <Menu size={22} strokeWidth={2.2} />
          {totalAlerts > 0 && <span className="vox-m-dot-badge" aria-label={`${totalAlerts} alertes`} />}
        </button>

        {/* Décalé à gauche à côté du menu : logo + nom RESONO compacts */}
        <button
          type="button"
          className="resono-m-brand-left"
          onClick={() => onNavigate('vox_feed')}
          aria-label="Accueil RESONO"
        >
          <ResonoMonogram size={20} variant={uiTheme === 'light' ? 'light' : 'color'} withContainer />
          <span className="vox-m-wordmark resono-wordmark-text resono-m-wordmark-sm">RESONO</span>
        </button>

        {/* Droite : icône montrant qui est connecté ou non connecté */}
        {currentUser ? (
          <button
            type="button"
            className="resono-m-profile-status-btn connected"
            onClick={() => onNavigate('vox_profile')}
            aria-label={`Connecté en tant que ${currentUser.displayName}`}
            title={`Connecté : ${currentUser.displayName}`}
          >
            <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={34} />
            <span className="resono-status-dot online" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="resono-m-profile-status-btn disconnected"
            onClick={onOpenAuth}
            aria-label="Non connecté — Se connecter"
            title="Non connecté"
          >
            <UserX size={18} strokeWidth={2} />
            <span className="resono-status-dot offline" aria-hidden="true" />
          </button>
        )}
      </header>
    );
  }

  const title = PAGE_TITLES[activePage] ?? 'RESONO';

  return (
    <header className="vox-m-header vox-m-header-inner" aria-label="Navigation mobile">
      <div className="vox-m-inner-left">
        {canGoBack || activePage === 'vox_post' || activePage === 'vox_tag' || isLocalSection ? (
          <button type="button" className="vox-m-icon-btn" onClick={onBack} aria-label="Retour">
            <ChevronLeft size={21} />
          </button>
        ) : (
          <button type="button" className="resono-m-menu-btn" onClick={onOpenMenu} aria-label="Ouvrir le menu">
            <Menu size={21} strokeWidth={2.2} />
          </button>
        )}
      </div>

      <h1 className="vox-m-inner-title">{title}</h1>

      <div className="vox-m-header-actions">
        <button type="button" className="resono-m-menu-btn" onClick={onOpenMenu} aria-label="Menu RESONO">
          <Menu size={20} strokeWidth={2.2} />
          {totalAlerts > 0 && <span className="vox-m-dot-badge" aria-hidden="true" />}
        </button>
        {currentUser ? (
          <button
            type="button"
            className="resono-m-profile-status-btn connected compact"
            onClick={() => onNavigate('vox_profile')}
            aria-label="Mon profil"
          >
            <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={30} />
            <span className="resono-status-dot online" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="resono-m-profile-status-btn disconnected compact"
            onClick={onOpenAuth}
            aria-label="Non connecté — Se connecter"
          >
            <UserX size={16} strokeWidth={2} />
            <span className="resono-status-dot offline" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
};

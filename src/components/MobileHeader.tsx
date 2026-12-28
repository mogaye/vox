import React from 'react';
import {
  Bell,
  ChevronLeft,
  Compass,
  Headphones,
  LogIn,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type { AppPage } from '../types/audio';
import type { VoxUser } from '../types/vox';
import { VoxAvatar } from './VoxGraphics';

interface MobileHeaderProps {
  activePage: AppPage;
  isLocalSection: boolean;
  canGoBack: boolean;
  currentUser: VoxUser | null;
  uiTheme: 'dark' | 'light';
  unreadNotifications: number;
  searchValue: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: (val: string) => void;
  onBack: () => void;
  onNavigate: (page: AppPage) => void;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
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
  vox_legal: 'Mentions légales',
  vox_help: 'Aide',
  vox_not_found: 'Introuvable',
  settings: 'Réglages',
  home: 'Audio local',
  all: 'Bibliothèque audio',
  playlists: 'Playlists',
  categories: 'Catégories',
  favorites: 'Favoris',
  recent: 'Récents',
  history: 'Historique',
  transcriptions: 'Transcriptions',
  folders: 'Dossiers',
  storage: 'Stockage',
};

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  activePage,
  isLocalSection,
  canGoBack,
  currentUser,
  uiTheme,
  unreadNotifications,
  searchValue,
  onSearchChange,
  onSearchSubmit,
  onBack,
  onNavigate,
  onToggleTheme,
  onOpenAuth,
}) => {
  const isFeed = activePage === 'vox_feed' || activePage === 'vox_vitrine';

  if (isFeed) {
    const firstName = currentUser?.displayName?.trim().split(/\s+/)[0] ?? null;

    return (
      <header className="vox-m-header vox-m-header-feed" aria-label="En-tête mobile VOX">
        <div className="vox-m-header-top">
          <div className="vox-m-brand-block">
            <button
              type="button"
              className="vox-m-wordmark-btn"
              onClick={() => onNavigate('vox_feed')}
              aria-label="Accueil VOX"
            >
              <span className="vox-m-logo-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none">
                  <path
                    d="M4 12c2.2 0 2.2-6 4.4-6s2.2 12 4.4 12 2.2-9 4.4-9 2.2 3 2.8 3"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="vox-m-wordmark">VOX</span>
            </button>
            <span className="vox-m-greeting">
              {firstName ? (
                <>
                  Bonjour, <strong>{firstName}</strong>
                </>
              ) : (
                'Votre voix. Votre monde.'
              )}
            </span>
          </div>

          <div className="vox-m-header-actions">
            <button
              type="button"
              className="vox-m-icon-btn"
              onClick={onToggleTheme}
              aria-label={uiTheme === 'light' ? 'Activer le mode sombre' : 'Activer le mode clair'}
              title={uiTheme === 'light' ? 'Mode sombre' : 'Mode clair'}
            >
              {uiTheme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>

            <button
              type="button"
              className="vox-m-icon-btn"
              onClick={() => onNavigate('vox_notifications')}
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={15} />
              {unreadNotifications > 0 && (
                <span className="vox-m-dot-badge" aria-label={`${unreadNotifications} non lues`} />
              )}
            </button>

            {currentUser ? (
              <button
                type="button"
                className="vox-m-avatar-btn"
                onClick={() => onNavigate('vox_profile')}
                aria-label="Mon profil"
              >
                <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={30} />
              </button>
            ) : (
              <button
                type="button"
                className="vox-m-icon-btn vox-m-auth-btn"
                onClick={onOpenAuth}
                aria-label="Connexion"
                title="Connexion"
              >
                <LogIn size={15} />
              </button>
            )}
          </div>
        </div>

        <form
          className="vox-m-search-row"
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit(searchValue.trim());
          }}
        >
          <div className="vox-m-search-field">
            <Search size={15} className="vox-m-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="vox-m-search-input"
              placeholder="Rechercher sur VOX…"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
            />
            {searchValue && (
              <button
                type="button"
                className="vox-m-search-clear"
                onClick={() => onSearchChange('')}
                aria-label="Effacer la recherche"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button
            type="button"
            className="vox-m-filter-btn"
            onClick={() => onNavigate('vox_discover')}
            aria-label="Filtres et exploration"
            title="Explorer & filtres"
          >
            <SlidersHorizontal size={15} />
          </button>
        </form>
      </header>
    );
  }

  const title = PAGE_TITLES[activePage] ?? 'VOX';

  return (
    <header className="vox-m-header vox-m-header-inner" aria-label="Navigation mobile">
      <div className="vox-m-inner-left">
        {canGoBack || activePage === 'vox_post' || activePage === 'vox_tag' || isLocalSection ? (
          <button
            type="button"
            className="vox-m-icon-btn"
            onClick={onBack}
            aria-label="Retour"
          >
            <ChevronLeft size={21} />
          </button>
        ) : (
          <button
            type="button"
            className="vox-m-icon-btn"
            onClick={() => onNavigate('vox_feed')}
            aria-label="Accueil"
          >
            <span className="vox-m-logo-mark vox-m-logo-sm" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none">
                <path
                  d="M4 12c2.2 0 2.2-6 4.4-6s2.2 12 4.4 12 2.2-9 4.4-9 2.2 3 2.8 3"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
        )}
      </div>

      <h1 className="vox-m-inner-title">{title}</h1>

      <div className="vox-m-header-actions">
        {activePage === 'vox_discover' ? null : (
          <button
            type="button"
            className="vox-m-icon-btn"
            onClick={() => onNavigate(isLocalSection ? 'vox_feed' : 'vox_discover')}
            aria-label={isLocalSection ? 'Retour au fil' : 'Explorer'}
          >
            {isLocalSection ? <Compass size={18} /> : <Search size={18} />}
          </button>
        )}
        {!isLocalSection && activePage === 'vox_profile' && (
          <button
            type="button"
            className="vox-m-icon-btn"
            onClick={() => onNavigate('home')}
            aria-label="Audio local"
            title="Audio local"
          >
            <Headphones size={18} />
          </button>
        )}
        <button
          type="button"
          className="vox-m-icon-btn"
          onClick={onToggleTheme}
          aria-label={uiTheme === 'light' ? 'Mode sombre' : 'Mode clair'}
        >
          {uiTheme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
        </button>
      </div>
    </header>
  );
};

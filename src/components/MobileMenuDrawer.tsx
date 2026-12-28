import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Bookmark,
  Compass,
  Crown,
  Flag,
  Globe2,
  Headphones,
  HelpCircle,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Music,
  PlusCircle,
  Radio,
  Search,
  Settings,
  Shield,
  Sun,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import type { AppPage } from '../types/audio';
import type { VoxUser } from '../types/vox';
import { VoxAvatar } from './VoxGraphics';
import { ResonoMonogram } from './ResonoLogo';

interface MobileMenuDrawerProps {
  open: boolean;
  activePage: AppPage;
  currentUser: VoxUser | null;
  uiTheme: 'dark' | 'light';
  unreadNotifications: number;
  unreadMessages: number;
  onClose: () => void;
  onNavigate: (page: AppPage) => void;
  onOpenFriendsTab: (tab: 'suggestions' | 'following' | 'followers') => void;
  onOpenPagesTab: (onlyFollowed: boolean) => void;
  onSearchSubmit: (query: string) => void;
  onToggleTheme: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onLogout: () => void;
}

export const MobileMenuDrawer: React.FC<MobileMenuDrawerProps> = ({
  open,
  activePage,
  currentUser,
  uiTheme,
  unreadNotifications,
  unreadMessages,
  onClose,
  onNavigate,
  onOpenFriendsTab,
  onOpenPagesTab,
  onSearchSubmit,
  onToggleTheme,
  onOpenAuth,
  onLogout,
}) => {
  const [searchText, setSearchText] = useState('');

  if (!open) return null;

  const go = (page: AppPage) => {
    onNavigate(page);
    onClose();
  };

  return (
    <div className="resono-drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Menu RESONO">
      <aside className="resono-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="resono-drawer-head">
          <button type="button" className="resono-drawer-brand" onClick={() => go('vox_feed')}>
            <ResonoMonogram size={24} variant={uiTheme === 'light' ? 'light' : 'color'} withContainer />
            <span className="resono-wordmark-text">RESONO</span>
          </button>
          <button type="button" className="vox-m-icon-btn" onClick={onClose} aria-label="Fermer le menu">
            <X size={18} />
          </button>
        </div>

        {/* Statut de connexion compact */}
        <div className="resono-drawer-account">
          {currentUser ? (
            <button type="button" className="resono-drawer-profile-btn" onClick={() => go('vox_profile')}>
              <span className="resono-avatar-status-wrap">
                <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={42} />
                <span className="resono-status-dot online" aria-hidden="true" />
              </span>
              <div className="resono-drawer-profile-meta">
                <strong>{currentUser.displayName}</strong>
                <span>@{currentUser.handle} · Connecté</span>
              </div>
            </button>
          ) : (
            <div className="resono-drawer-guest">
              <div className="resono-drawer-guest-meta">
                <span className="resono-status-dot offline" aria-hidden="true" />
                <span>Non connecté</span>
              </div>
              <div className="resono-drawer-guest-actions">
                <button
                  type="button"
                  className="vox-m-cta-primary vox-m-cta-sm"
                  onClick={() => {
                    onClose();
                    onOpenAuth('login');
                  }}
                >
                  <LogIn size={14} /> Connexion
                </button>
                <button
                  type="button"
                  className="vox-m-cta-secondary vox-m-cta-sm"
                  onClick={() => {
                    onClose();
                    onOpenAuth('register');
                  }}
                >
                  <UserPlus size={14} /> Créer
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Recherche rapide */}
        <form
          className="resono-drawer-search"
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit(searchText.trim());
            onClose();
          }}
        >
          <Search size={15} className="resono-drawer-search-icon" />
          <input
            type="search"
            placeholder="Rechercher personnes, publications, sujets…"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </form>

        <div className="resono-drawer-scroll">
          {/* Univers principaux */}
          <div className="resono-drawer-section">
            <div className="resono-drawer-section-title">Univers</div>
            <div className="resono-drawer-grid">
              <button
                type="button"
                className={`resono-drawer-tile ${activePage === 'vox_feed' ? 'active' : ''}`}
                onClick={() => go('vox_feed')}
              >
                <Home size={18} />
                <span>Réseau social</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-tile ${activePage === 'all' ? 'active' : ''}`}
                onClick={() => go('all')}
              >
                <Music size={18} />
                <span>Audio</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-tile ${activePage === 'home' ? 'active' : ''}`}
                onClick={() => go('home')}
              >
                <Headphones size={18} />
                <span>Mode musique</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-tile ${activePage.startsWith('radio_') ? 'active' : ''}`}
                onClick={() => go('radio_home')}
              >
                <Radio size={18} />
                <span>RESONO Radio</span>
              </button>
            </div>
          </div>

          {/* Communauté */}
          <div className="resono-drawer-section">
            <div className="resono-drawer-section-title">Communauté</div>
            <div className="resono-drawer-list">
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_discover' ? 'active' : ''}`}
                onClick={() => go('vox_discover')}
              >
                <Compass size={18} />
                <span>Explorer le réseau</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_friends' ? 'active' : ''}`}
                onClick={() => {
                  onOpenFriendsTab('suggestions');
                  onClose();
                }}
              >
                <Users size={18} />
                <span>Amis & suggestions</span>
              </button>
              <button
                type="button"
                className="resono-drawer-item"
                onClick={() => {
                  onOpenFriendsTab('following');
                  onClose();
                }}
              >
                <UserCheck size={18} />
                <span>Personnes que je suis</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_groups' ? 'active' : ''}`}
                onClick={() => go('vox_groups')}
              >
                <UsersRound size={18} />
                <span>Groupes</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_pages' ? 'active' : ''}`}
                onClick={() => {
                  onOpenPagesTab(false);
                  onClose();
                }}
              >
                <Flag size={18} />
                <span>Pages</span>
              </button>
              <button
                type="button"
                className="resono-drawer-item"
                onClick={() => {
                  onOpenPagesTab(true);
                  onClose();
                }}
              >
                <Bookmark size={18} />
                <span>Pages que je suis</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_messages' ? 'active' : ''}`}
                onClick={() => go('vox_messages')}
              >
                <MessageCircle size={18} />
                <span>Messages</span>
                {unreadMessages > 0 && <span className="resono-drawer-badge">{unreadMessages > 99 ? '99+' : unreadMessages}</span>}
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_notifications' ? 'active' : ''}`}
                onClick={() => go('vox_notifications')}
              >
                <Bell size={18} />
                <span>Notifications</span>
                {unreadNotifications > 0 && (
                  <span className="resono-drawer-badge">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>
                )}
              </button>
            </div>
          </div>

          {/* Radio & Outils */}
          <div className="resono-drawer-section">
            <div className="resono-drawer-section-title">Radio & Compte</div>
            <div className="resono-drawer-list">
              <button type="button" className="resono-drawer-item" onClick={() => go('radio_explore')}>
                <Globe2 size={18} />
                <span>Catalogue radios monde</span>
              </button>
              <button type="button" className="resono-drawer-item" onClick={() => go('radio_submit')}>
                <PlusCircle size={18} />
                <span>Proposer une radio</span>
              </button>
              <button type="button" className="resono-drawer-item" onClick={() => go('radio_premium')}>
                <Crown size={18} />
                <span>Offre Free & Premium</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_collections' ? 'active' : ''}`}
                onClick={() => go('vox_collections')}
              >
                <Bookmark size={18} />
                <span>Enregistrés</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_stats' ? 'active' : ''}`}
                onClick={() => go('vox_stats')}
              >
                <BarChart3 size={18} />
                <span>Statistiques</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'settings' ? 'active' : ''}`}
                onClick={() => go('settings')}
              >
                <Settings size={18} />
                <span>Paramètres</span>
              </button>
              <button type="button" className="resono-drawer-item" onClick={onToggleTheme}>
                {uiTheme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                <span>{uiTheme === 'light' ? 'Activer le mode sombre' : 'Activer le mode clair'}</span>
              </button>
              <button
                type="button"
                className={`resono-drawer-item ${activePage === 'vox_help' ? 'active' : ''}`}
                onClick={() => go('vox_help')}
              >
                <HelpCircle size={18} />
                <span>Aide & confidentialité</span>
              </button>
            </div>
          </div>

          {currentUser?.role === 'admin' && (
            <div className="resono-drawer-section">
              <div className="resono-drawer-section-title">Administration</div>
              <div className="resono-drawer-list">
                <button type="button" className="resono-drawer-item" onClick={() => go('radio_admin')}>
                  <Shield size={18} />
                  <span>Admin RESONO Radio</span>
                </button>
                <button type="button" className="resono-drawer-item" onClick={() => go('vox_admin')}>
                  <Shield size={18} />
                  <span>Modération réseau</span>
                </button>
              </div>
            </div>
          )}

          {currentUser && (
            <button
              type="button"
              className="resono-drawer-logout"
              onClick={() => {
                onClose();
                onLogout();
              }}
            >
              <LogOut size={16} />
              <span>Se déconnecter</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};

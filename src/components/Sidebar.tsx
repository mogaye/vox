import React, { useState } from 'react';
import {
  Activity,
  Bell,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  Feather,
  Flag,
  FolderOpen,
  Globe2,
  HardDrive,
  Heart,
  History,
  Home,
  Layers,
  ListMusic,
  MessageCircle,
  Mic,
  Music2,
  Radio,
  Settings,
  Shield,
  User,
  Users,
  UsersRound,
} from 'lucide-react';
import type { AppPage, Playlist, ScanProgress } from '../types/audio';
import type { VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { getArtworkUrl, getVoxMediaUrl } from '../utils/format';
import { ResonoMonogram } from './ResonoLogo';

interface SidebarProps {
  activePage: AppPage;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: (page: AppPage) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onOpenComposer: () => void;
  onOpenAuth: () => void;
  currentUser: VoxUser | null;
  suggestedUsers?: VoxUser[];
  webUrl?: string | null;
  unreadNotifications: number;
  unreadMessages: number;
  playlists: Playlist[];
  totalTracks: number;
  favoritesCount: number;
  unclassifiedCount: number;
  transcriptionsCount: number;
  scanProgress: ScanProgress;
  hasPendingScan: boolean;
  onTriggerScan: () => void;
  onResumeScan: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  collapsed,
  onToggleCollapse,
  onNavigate,
  onOpenPlaylist,
  onOpenComposer,
  onOpenAuth,
  currentUser,
  suggestedUsers = [],
  webUrl = null,
  unreadNotifications,
  unreadMessages,
  playlists,
  totalTracks,
  favoritesCount,
  unclassifiedCount,
  transcriptionsCount,
  scanProgress,
  hasPendingScan,
  onTriggerScan,
  onResumeScan,
}) => {
  const isLocalPage =
    activePage === 'home' ||
    activePage === 'all' ||
    activePage === 'playlists' ||
    activePage === 'categories' ||
    activePage === 'favorites' ||
    activePage === 'recent' ||
    activePage === 'history' ||
    activePage === 'transcriptions' ||
    activePage === 'folders' ||
    activePage === 'storage';

  const [localExpanded, setLocalExpanded] = useState<boolean>(isLocalPage);

  const socialNav: { id: AppPage; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'vox_feed', label: 'Fil d’actualité', icon: <Globe2 size={17} /> },
    {
      id: 'vox_messages',
      label: 'Messages',
      icon: <MessageCircle size={17} />,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
    },
    { id: 'vox_discover', label: 'Découvrir', icon: <Compass size={17} /> },
    { id: 'vox_friends', label: 'Amis', icon: <Users size={17} /> },
    { id: 'vox_groups', label: 'Groupes', icon: <UsersRound size={17} /> },
    { id: 'vox_pages', label: 'Pages', icon: <Flag size={17} /> },
    {
      id: 'vox_notifications',
      label: 'Notifications',
      icon: <Bell size={17} />,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
    },
    { id: 'vox_collections', label: 'Favoris', icon: <Bookmark size={17} /> },
    { id: 'vox_profile', label: 'Profil', icon: <User size={17} /> },
    ...(currentUser?.role === 'admin'
      ? [{ id: 'vox_admin' as AppPage, label: 'Administration', icon: <Shield size={17} /> }]
      : []),
  ];

  const localNav: { id: AppPage; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Accueil audio', icon: <Home size={15} /> },
    { id: 'all', label: 'Tous les audios', icon: <Music2 size={15} />, badge: totalTracks || undefined },
    { id: 'playlists', label: 'Playlists', icon: <ListMusic size={15} /> },
    {
      id: 'categories',
      label: 'Catégories',
      icon: <Layers size={15} />,
      badge: unclassifiedCount > 0 ? unclassifiedCount : undefined,
    },
    { id: 'favorites', label: 'Favoris locaux', icon: <Heart size={15} />, badge: favoritesCount || undefined },
    { id: 'recent', label: 'Récemment écoutés', icon: <Clock size={15} /> },
    { id: 'history', label: 'Historique', icon: <History size={15} /> },
    {
      id: 'transcriptions',
      label: 'Transcriptions',
      icon: <Mic size={15} />,
      badge: transcriptionsCount || undefined,
    },
    { id: 'folders', label: 'Dossiers locaux', icon: <FolderOpen size={15} /> },
    { id: 'storage', label: 'Stockage local', icon: <HardDrive size={15} /> },
  ];

  const isScanning = scanProgress.status === 'scanning';
  const quickPlaylists = playlists.filter((p) => p.trackCount > 0).slice(0, 6);
  const promoAvatars = suggestedUsers.filter((u) => u.id !== currentUser?.id).slice(0, 2);

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* En-tête profil façon maquette : badge artistique + avatar superposé centrés */}
      {!collapsed ? (
        <div
          className="sidebar-brand-wrap"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '6px 6px 10px',
            position: 'relative',
          }}
        >
          <button
            type="button"
            className="btn btn-icon btn-ghost sidebar-collapse-btn"
            onClick={onToggleCollapse}
            title="Réduire la barre latérale"
            style={{ position: 'absolute', right: 0, top: 0, padding: 5 }}
          >
            <ChevronLeft size={15} />
          </button>

          <div
            onClick={currentUser ? () => onNavigate('vox_profile') : onOpenAuth}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', marginBottom: 8 }}
            title={currentUser ? `Ouvrir le profil @${currentUser.handle}` : 'Connexion / Créer un compte'}
          >
            {/* Monogramme officiel RESONO à gauche */}
            <div
              className="sidebar-vox-disc"
              style={{
                width: 48,
                height: 48,
                borderRadius: 15,
                display: 'grid',
                placeItems: 'center',
                marginRight: -12,
                boxShadow: '0 8px 20px rgba(75, 59, 255, 0.28)',
              }}
            >
              <ResonoMonogram size={48} variant="color" withContainer />
            </div>
            {/* Avatar utilisateur superposé à droite */}
            <div
              className="vox-avatar sidebar-avatar-badge"
              style={{
                width: 50,
                height: 50,
                fontSize: 17,
                border: '3px solid var(--vox-charcoal)',
                boxShadow: '0 8px 20px rgba(15, 23, 42, 0.14)',
              }}
            >
              {currentUser?.avatarPath ? (
                <img src={getVoxMediaUrl(currentUser.avatarPath) ?? ''} alt="" className="vox-natural-media" />
              ) : currentUser ? (
                <span>{currentUser.displayName.slice(0, 1).toUpperCase()}</span>
              ) : (
                <User size={20} />
              )}
            </div>
          </div>

          <div
            className="nav-hide-tablet"
            onClick={currentUser ? () => onNavigate('vox_profile') : onOpenAuth}
            style={{ textAlign: 'center', cursor: 'pointer' }}
          >
            <div
              style={{
                fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
                fontWeight: 700,
                fontSize: 14.5,
                letterSpacing: currentUser ? '-0.01em' : '0.14em',
                lineHeight: 1.2,
              }}
            >
              {currentUser ? currentUser.displayName : 'RESONO'}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {currentUser ? `@${currentUser.handle}` : 'Sound propagates.'}
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-icon btn-ghost"
          onClick={onToggleCollapse}
          title="Développer le menu"
          style={{ padding: 6 }}
        >
          <ChevronRight size={16} />
        </button>
      )}

      {/* Navigation principale */}
      <nav className="nav-list" style={{ width: '100%' }}>
        {socialNav.map((item) => (
          <button
            key={item.id}
            data-testid={`nav-${item.id}`}
            className={`nav-item ${activePage === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
            title={item.label}
          >
            {item.icon}
            {!collapsed && <span className="nav-hide-tablet">{item.label}</span>}
            {!collapsed && item.badge !== undefined && <span className="nav-badge nav-hide-tablet">{item.badge}</span>}
          </button>
        ))}

        <button
          data-testid="nav-settings"
          className={`nav-item ${activePage === 'settings' ? 'active' : ''}`}
          onClick={() => onNavigate('settings')}
          title="Paramètres"
        >
          <Settings size={17} />
          {!collapsed && <span className="nav-hide-tablet">Paramètres</span>}
        </button>

        {/* Accès rapide RESONO Radio (catalogue mondial indépendant) */}
        <button
          type="button"
          data-testid="nav-radio_home"
          className={`nav-item ${activePage.startsWith('radio_') ? 'active' : ''}`}
          onClick={() => onNavigate('radio_home')}
          title="RESONO Radio — Catalogue mondial"
          style={{ marginTop: 4 }}
        >
          <Radio size={17} color={activePage.startsWith('radio_') ? undefined : '#ff4d6d'} />
          {!collapsed && <span className="nav-hide-tablet">RESONO Radio</span>}
        </button>

        {/* Bouton secondaire Mon Audio Local */}
        <div style={{ marginTop: 6, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
          <button
            type="button"
            className={`nav-item ${isLocalPage ? 'active' : ''}`}
            data-testid="nav-local-audio-toggle"
            onClick={() => {
              if (collapsed) {
                onNavigate('all');
              } else {
                setLocalExpanded((prev) => !prev);
              }
            }}
            title="Audio personnel stocké sur l’appareil"
            style={{ justifyContent: 'space-between' }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Music2 size={16} />
              {!collapsed && <span className="nav-hide-tablet" style={{ fontSize: 13 }}>Mon Audio Local</span>}
            </span>
            {!collapsed && (
              <span className="nav-hide-tablet" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {totalTracks > 0 && <span className="nav-badge">{totalTracks}</span>}
                {localExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </span>
            )}
          </button>

          {(localExpanded || isLocalPage) && !collapsed && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingLeft: 8, marginTop: 4 }}>
              {localNav.map((item) => (
                <button
                  key={item.id}
                  data-testid={`nav-${item.id}`}
                  className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                  onClick={() => onNavigate(item.id)}
                  style={{ fontSize: 12.5, padding: '7px 10px' }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
                </button>
              ))}

              {quickPlaylists.length > 0 && (
                <div className="dock-tiles" style={{ marginTop: 6 }}>
                  {quickPlaylists.map((pl) => {
                    const art = pl.coverArtworks[0] ? getArtworkUrl(pl.coverArtworks[0]) : null;
                    return (
                      <button
                        key={pl.id}
                        className="dock-tile"
                        title={`${pl.name} (${pl.trackCount})`}
                        onClick={() => onOpenPlaylist(pl.id)}
                      >
                        {art ? (
                          <img src={art} alt={pl.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <ListMusic size={14} color="#315BFF" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                style={{
                  marginTop: 6,
                  padding: '8px 10px',
                  borderRadius: 12,
                  background: 'rgba(133, 43, 255, 0.06)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600 }}>
                  <Activity size={12} color={isScanning ? '#315BFF' : '#852BFF'} />
                  <span>
                    {isScanning
                      ? `${scanProgress.analyzedCount}/${scanProgress.detectedCount} analysés`
                      : scanProgress.status === 'paused' || hasPendingScan
                        ? 'Analyse interrompue'
                        : `${totalTracks} fichiers privés`}
                  </span>
                </div>
                {scanProgress.status === 'paused' || hasPendingScan ? (
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: 6, padding: '5px 8px', fontSize: 11 }}
                    onClick={onResumeScan}
                  >
                    Reprendre l’analyse
                  </button>
                ) : (
                  <button
                    className="btn"
                    style={{ width: '100%', marginTop: 6, padding: '5px 8px', fontSize: 11 }}
                    onClick={onTriggerScan}
                    disabled={isScanning}
                  >
                    {isScanning ? 'Analyse active...' : 'Rescanner mes dossiers'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Carte basse façon maquette : Publier + Accès Web / Mobile VOX */}
      <div className="sidebar-footer" style={{ borderTop: 'none', paddingTop: 4 }}>
        <button
          type="button"
          className="btn btn-primary"
          data-testid="sidebar-publish-btn"
          onClick={onOpenComposer}
          style={{ width: '100%', justifyContent: 'center', padding: '10px 12px', fontWeight: 700 }}
          title="Publier sur VOX"
        >
          <Feather size={15} />
          {!collapsed && <span className="nav-hide-tablet">Publier sur VOX</span>}
        </button>

        {!collapsed && (
          <div
            className="nav-hide-tablet"
            onClick={() => (webUrl ? getVoxClient().voxOpenExternalUrl(webUrl) : onNavigate('settings'))}
            style={{
              marginTop: 6,
              padding: '14px 12px',
              borderRadius: 18,
              border: '1.5px dashed var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              position: 'relative',
              textAlign: 'center',
            }}
            title={webUrl ? `Ouvrir la version Web sur ${webUrl}` : 'Accéder aux réglages Web & Mobile'}
          >
            <div style={{ position: 'relative', width: 46, height: 46 }}>
              <ResonoMonogram size={46} variant="color" withContainer />
              {promoAvatars[0]?.avatarPath && (
                <img
                  src={getVoxMediaUrl(promoAvatars[0].avatarPath) ?? ''}
                  alt=""
                  style={{
                    position: 'absolute',
                    left: -10,
                    bottom: -4,
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    border: '2px solid var(--vox-charcoal)',
                    objectFit: 'cover',
                  }}
                />
              )}
              {promoAvatars[1]?.avatarPath && (
                <img
                  src={getVoxMediaUrl(promoAvatars[1].avatarPath) ?? ''}
                  alt=""
                  style={{
                    position: 'absolute',
                    right: -10,
                    top: -4,
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    border: '2px solid var(--vox-charcoal)',
                    objectFit: 'cover',
                  }}
                />
              )}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
              <span>RESONO Web & Mobile</span>
              <ExternalLink size={11} />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

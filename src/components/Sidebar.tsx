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
  Feather,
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
  Settings,
  Shield,
  User,
} from 'lucide-react';
import type { AppPage, Playlist, ScanProgress } from '../types/audio';
import type { VoxUser } from '../types/vox';
import { getArtworkUrl, getVoxMediaUrl } from '../utils/format';
import { VoxLogo } from './VoxGraphics';

interface SidebarProps {
  activePage: AppPage;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: (page: AppPage) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onOpenComposer: () => void;
  onOpenAuth: () => void;
  currentUser: VoxUser | null;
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

  const socialNav: { id: AppPage; label: string; icon: React.ReactNode; badge?: number; adminOnly?: boolean }[] = [
    { id: 'vox_feed', label: 'Fil VOX', icon: <Globe2 size={17} /> },
    { id: 'vox_discover', label: 'Découvrir', icon: <Compass size={17} /> },
    {
      id: 'vox_messages',
      label: 'Messages',
      icon: <MessageCircle size={17} />,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
    },
    {
      id: 'vox_notifications',
      label: 'Notifications',
      icon: <Bell size={17} />,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
    },
    { id: 'vox_collections', label: 'Favoris & Collections', icon: <Bookmark size={17} /> },
    { id: 'vox_profile', label: 'Mon Profil', icon: <User size={17} /> },
    ...(currentUser?.role === 'admin'
      ? [{ id: 'vox_admin' as AppPage, label: 'Administration', icon: <Shield size={17} color="#20D9FF" /> }]
      : []),
  ];

  const localNav: { id: AppPage; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Accueil audio', icon: <Home size={16} /> },
    { id: 'all', label: 'Tous les audios', icon: <Music2 size={16} />, badge: totalTracks || undefined },
    { id: 'playlists', label: 'Playlists', icon: <ListMusic size={16} /> },
    {
      id: 'categories',
      label: 'Catégories',
      icon: <Layers size={16} />,
      badge: unclassifiedCount > 0 ? unclassifiedCount : undefined,
    },
    { id: 'favorites', label: 'Favoris locaux', icon: <Heart size={16} />, badge: favoritesCount || undefined },
    { id: 'recent', label: 'Récemment écoutés', icon: <Clock size={16} /> },
    { id: 'history', label: 'Historique', icon: <History size={16} /> },
    {
      id: 'transcriptions',
      label: 'Transcriptions',
      icon: <Mic size={16} />,
      badge: transcriptionsCount || undefined,
    },
    { id: 'folders', label: 'Dossiers locaux', icon: <FolderOpen size={16} /> },
    { id: 'storage', label: 'Stockage local', icon: <HardDrive size={16} /> },
  ];

  const isScanning = scanProgress.status === 'scanning';
  const quickPlaylists = playlists.filter((p) => p.trackCount > 0).slice(0, 6);

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div
        className="brand-header"
        style={{ justifyContent: collapsed ? 'center' : 'space-between', width: '100%' }}
      >
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
          onClick={() => (collapsed ? onToggleCollapse() : onNavigate('vox_feed'))}
          title="VOX — Your Voice. Your World."
        >
          <VoxLogo size={36} showText={false} />
          {!collapsed && (
            <div className="nav-hide-tablet">
              <div className="brand-title" style={{ letterSpacing: '0.06em' }}>
                VOX
              </div>
              <div className="brand-sub">Your Voice. Your World.</div>
            </div>
          )}
        </div>
        {!collapsed && (
          <button
            className="btn btn-icon btn-ghost"
            onClick={onToggleCollapse}
            title="Réduire la barre latérale"
            style={{ padding: 5 }}
          >
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      {collapsed && (
        <button
          className="btn btn-icon btn-ghost"
          onClick={onToggleCollapse}
          title="Développer la barre latérale"
          style={{ padding: 6 }}
        >
          <ChevronRight size={16} />
        </button>
      )}

      <button
        type="button"
        className="btn btn-primary"
        data-testid="sidebar-publish-btn"
        onClick={onOpenComposer}
        style={{
          width: '100%',
          justifyContent: 'center',
          padding: collapsed ? '10px 8px' : '11px 14px',
          marginBottom: 4,
          fontWeight: 700,
        }}
        title="Publier sur VOX"
      >
        <Feather size={16} />
        {!collapsed && <span className="nav-hide-tablet">Publier sur VOX</span>}
      </button>

      {!collapsed && <div className="nav-section-label nav-hide-tablet">Réseau social</div>}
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

        {/* Section secondaire dédiée aux fichiers audio locaux de l'appareil */}
        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
          <button
            type="button"
            className="nav-item"
            data-testid="nav-local-audio-toggle"
            onClick={() => {
              if (collapsed) {
                onNavigate('all');
              } else {
                setLocalExpanded((prev) => !prev);
              }
            }}
            title="Audio personnel stocké sur l’appareil"
            style={{ justifyContent: 'space-between', color: isLocalPage ? '#20D9FF' : 'var(--text-secondary)' }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Music2 size={16} color={isLocalPage ? '#20D9FF' : '#a78bfa'} />
              {!collapsed && <span className="nav-hide-tablet" style={{ fontSize: 12.5, fontWeight: 700 }}>Mon Audio Local</span>}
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
                          <ListMusic size={14} color="#a78bfa" />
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
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600 }}>
                  <Activity size={12} color={isScanning ? '#20D9FF' : '#852BFF'} />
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

      <div className="sidebar-footer">
        <button
          data-testid="nav-settings"
          className={`nav-item ${activePage === 'settings' ? 'active' : ''}`}
          onClick={() => onNavigate('settings')}
          title={collapsed ? 'Paramètres' : undefined}
        >
          <Settings size={17} />
          {!collapsed && <span>Paramètres</span>}
        </button>

        {!collapsed && (
          <div
            onClick={currentUser ? () => onNavigate('vox_profile') : onOpenAuth}
            style={{
              marginTop: 6,
              padding: '9px 10px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              cursor: 'pointer',
            }}
          >
            <div className="vox-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
              {currentUser?.avatarPath ? (
                <img src={getVoxMediaUrl(currentUser.avatarPath) ?? ''} alt="" className="vox-natural-media" />
              ) : currentUser ? (
                <span>{currentUser.displayName.slice(0, 1).toUpperCase()}</span>
              ) : (
                <User size={15} />
              )}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {currentUser ? currentUser.displayName : 'Visiteur (non connecté)'}
              </div>
              <div style={{ fontSize: 11, color: '#20D9FF' }}>
                {currentUser ? `@${currentUser.handle}` : 'Connexion / Inscription'}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

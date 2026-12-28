import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileText,
  Flag,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import type { VoxAdminStats, VoxPost, VoxReport, VoxUser } from '../types/vox';
import { getVoxClient, getStoredToken } from '../api/client';
import { getVoxMediaUrl } from '../utils/format';

interface VoxAdminPageProps {
  currentUser: VoxUser | null;
  onRefreshFeed: () => Promise<void>;
  onToast: (msg: string) => void;
}

type AdminTab = 'overview' | 'reports' | 'users' | 'content';

export const VoxAdminPage: React.FC<VoxAdminPageProps> = ({
  currentUser,
  onRefreshFeed,
  onToast,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<VoxAdminStats | null>(null);
  const [users, setUsers] = useState<VoxUser[]>([]);
  const [reports, setReports] = useState<VoxReport[]>([]);
  const [posts, setPosts] = useState<VoxPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [noteByReport, setNoteByReport] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    const token = getStoredToken();
    if (!token || currentUser?.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const api = getVoxClient();
      const [s, u, r, p] = await Promise.all([
        api.voxAdminStats(token),
        api.voxAdminUsers(token),
        api.voxAdminReports(token),
        api.voxListFeed(token, { tab: 'world' }),
      ]);
      setStats(s);
      setUsers(u);
      setReports(r);
      setPosts(p);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erreur de chargement admin');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.role, onToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="vox-empty-card glass-panel" style={{ padding: 40, textAlign: 'center', marginTop: 24 }}>
        <ShieldAlert size={42} color="#f59e0b" style={{ margin: '0 auto 12px' }} />
        <h2 style={{ fontSize: 20, marginBottom: 8 }}>Accès réservé à l’administration VOX</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, maxWidth: 480, margin: '0 auto' }}>
          Seul le compte administrateur (le premier compte inscrit sur l’instance) peut modérer les contenus,
          gérer les comptes et traiter les signalements.
        </p>
      </div>
    );
  }

  const handleToggleSuspend = async (targetUser: VoxUser) => {
    const token = getStoredToken();
    if (!token) return;
    try {
      const suspended = await getVoxClient().voxAdminToggleSuspend(token, targetUser.id);
      onToast(suspended ? `${targetUser.displayName} suspendu.` : `${targetUser.displayName} réactivé.`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Impossible de modifier le statut.');
    }
  };

  const handleResolveReport = async (reportId: string, action: 'remove_target' | 'dismiss') => {
    const token = getStoredToken();
    if (!token) return;
    try {
      await getVoxClient().voxAdminResolveReport(token, reportId, action, noteByReport[reportId] ?? '');
      onToast(action === 'remove_target' ? 'Contenu modéré et retiré.' : 'Signalement classé.');
      await loadAll();
      await onRefreshFeed();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erreur lors du traitement');
    }
  };

  const handleDeletePost = async (postId: string) => {
    const token = getStoredToken();
    if (!token) return;
    try {
      await getVoxClient().voxDeletePost(token, postId);
      onToast('Publication supprimée par la modération.');
      await loadAll();
      await onRefreshFeed();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Suppression impossible');
    }
  };

  const openReports = reports.filter((r) => r.status === 'open');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: '20px 24px', borderRadius: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                background: 'linear-gradient(135deg, rgba(133,43,255,0.3), rgba(32,217,255,0.22))',
                border: '1px solid rgba(180,74,255,0.45)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Shield size={22} color="#20D9FF" />
            </div>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800 }}>Administration & Modération VOX</h1>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Tableau de bord complet : utilisateurs, publications, médias, commentaires, signalements et tendances
              </div>
            </div>
          </div>

          <button type="button" className="btn" onClick={loadAll} disabled={loading}>
            Actualiser
          </button>
        </div>

        <div className="vox-tabs-bar" style={{ marginTop: 16 }}>
          <button type="button" className={`vox-tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            <BarChart3 size={14} /> Statistiques & Tendances
          </button>
          <button type="button" className={`vox-tab ${tab === 'reports' ? 'active' : ''}`} onClick={() => setTab('reports')}>
            <Flag size={14} /> Signalements ({openReports.length})
          </button>
          <button type="button" className={`vox-tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
            <Users size={14} /> Utilisateurs ({users.length})
          </button>
          <button type="button" className={`vox-tab ${tab === 'content' ? 'active' : ''}`} onClick={() => setTab('content')}>
            <FileText size={14} /> Publications & Médias ({posts.length})
          </button>
        </div>
      </div>

      {tab === 'overview' && stats && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
              gap: 12,
            }}
          >
            {[
              { label: 'Utilisateurs', value: stats.usersCount, icon: <Users size={16} color="#20D9FF" /> },
              { label: 'Comptes suspendus', value: stats.suspendedUsersCount, icon: <UserX size={16} color="#fb7185" /> },
              { label: 'Publications', value: stats.postsCount, icon: <FileText size={16} color="#B44AFF" /> },
              { label: 'Photos', value: stats.photosCount, icon: <ImageIcon size={16} color="#34d399" /> },
              { label: 'Posters & Affiches', value: stats.postersCount, icon: <ImageIcon size={16} color="#f59e0b" /> },
              { label: 'Audios VOX', value: stats.audiosCount, icon: <Mic size={16} color="#20D9FF" /> },
              { label: 'Commentaires', value: stats.commentsCount, icon: <MessageSquare size={16} color="#a78bfa" /> },
              { label: 'Signalements ouverts', value: stats.openReportsCount, icon: <AlertTriangle size={16} color="#fb7185" /> },
            ].map((kpi) => (
              <div key={kpi.label} className="glass-panel" style={{ padding: '14px 16px', borderRadius: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{kpi.label}</span>
                  {kpi.icon}
                </div>
                <div style={{ fontSize: 26, fontWeight: 800 }}>{kpi.value}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
            <div className="glass-panel" style={{ padding: 18, borderRadius: 18 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Catégories actives</h3>
              {stats.categoryCounts.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Aucune catégorie publiée pour le moment.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {stats.categoryCounts.map((c) => (
                    <div
                      key={c.category}
                      style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}
                    >
                      <span>{c.category}</span>
                      <strong>{c.count}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-panel" style={{ padding: 18, borderRadius: 18 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Tendances (#Hashtags)</h3>
              {stats.topHashtags.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Aucun hashtag en tendance pour l’instant.</p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {stats.topHashtags.map((h) => (
                    <span key={h.tag} className="badge-pill">
                      #{h.tag} · {h.count}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {tab === 'reports' && (
        <div className="glass-panel" style={{ padding: 18, borderRadius: 18 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>File de modération & Signalements</h2>
          {reports.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
              <CheckCircle2 size={28} color="#34d399" style={{ margin: '0 auto 8px' }} />
              Aucun signalement enregistré.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <span className="badge-pill" style={{ marginRight: 8 }}>
                        {rep.targetType}
                      </span>
                      <strong>{rep.reason}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                        Signalé par @{rep.reporter?.handle ?? 'membre'} · Cible ID: {rep.targetId} · Statut :{' '}
                        <strong>{rep.status}</strong>
                      </div>
                    </div>
                  </div>
                  {rep.status === 'open' && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                      <input
                        className="text-input"
                        placeholder="Note de modération (facultatif)..."
                        value={noteByReport[rep.id] ?? ''}
                        onChange={(e) => setNoteByReport((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                        style={{ flex: 1, minWidth: 200 }}
                      />
                      <button
                        type="button"
                        className="btn"
                        style={{ borderColor: 'rgba(251,113,133,0.45)', color: '#fda4af' }}
                        onClick={() => handleResolveReport(rep.id, 'remove_target')}
                      >
                        <Trash2 size={14} /> Retirer / Suspendre
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleResolveReport(rep.id, 'dismiss')}
                      >
                        Classer sans suite
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="glass-panel" style={{ padding: 18, borderRadius: 18 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Gestion des utilisateurs</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {users.map((u) => (
              <div
                key={u.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 14px',
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="vox-avatar" style={{ width: 38, height: 38 }}>
                    {u.avatarPath ? (
                      <img src={getVoxMediaUrl(u.avatarPath) ?? ''} alt={u.displayName} className="vox-natural-media" />
                    ) : (
                      <span>{u.displayName.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {u.displayName} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>@{u.handle}</span>
                      {u.role === 'admin' && (
                        <span className="badge-pill" style={{ marginLeft: 8, fontSize: 10 }}>
                          Admin
                        </span>
                      )}
                      {u.isSuspended && (
                        <span
                          className="badge-pill"
                          style={{ marginLeft: 8, fontSize: 10, borderColor: '#fb7185', color: '#fda4af' }}
                        >
                          Suspendu
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {u.email ? `${u.email} · ` : ''}{u.country || 'International'} · {u.postsCount ?? 0} publications · {u.followersCount ?? 0} abonnés
                    </div>
                  </div>
                </div>

                {u.id !== currentUser.id && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleToggleSuspend(u)}
                    style={{
                      borderColor: u.isSuspended ? 'rgba(52,211,153,0.45)' : 'rgba(251,113,133,0.45)',
                    }}
                  >
                    {u.isSuspended ? (
                      <>
                        <UserCheck size={14} /> Réactiver
                      </>
                    ) : (
                      <>
                        <UserX size={14} /> Suspendre
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'content' && (
        <div className="glass-panel" style={{ padding: 18, borderRadius: 18 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Modération des publications & médias</h2>
          {posts.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Aucune publication disponible.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {posts.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 14px',
                    borderRadius: 14,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      @{p.author?.handle ?? 'membre'} · {p.kind} · {p.category} · {p.likesCount} j’aime · {p.commentsCount}{' '}
                      commentaires
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {p.title || p.body || 'Publication multimédia'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    style={{ borderColor: 'rgba(251,113,133,0.45)', color: '#fda4af' }}
                    onClick={() => handleDeletePost(p.id)}
                  >
                    <Trash2 size={14} /> Supprimer
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

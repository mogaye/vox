import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Globe2,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Send,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react';
import type { VoxGroup, VoxGroupPost, VoxPageEntity, VoxPagePost, VoxUser } from '../types/vox';
import { VOX_CATEGORIES } from '../types/vox';
import { getVoxClient } from '../api/client';
import { communityClient } from '../api/communityClient';
import { VoxAvatar, VoxEmptyIllustration } from '../components/VoxGraphics';
import { formatDateRelative } from '../utils/format';

// ==================== AMIS & SUGGESTIONS ====================

export type FriendsTab = 'suggestions' | 'following' | 'followers';

interface VoxFriendsPageProps {
  currentUser: VoxUser | null;
  token: string | null;
  initialTab?: FriendsTab;
  onOpenAuthor: (userId: string) => void;
  onStartDmWith: (userId: string) => void;
  onRequireAuth: () => void;
  onRefreshSocial: () => void;
  onToast: (msg: string) => void;
}

export const VoxFriendsPage: React.FC<VoxFriendsPageProps> = ({
  currentUser,
  token,
  initialTab = 'suggestions',
  onOpenAuthor,
  onStartDmWith,
  onRequireAuth,
  onRefreshSocial,
  onToast,
}) => {
  const client = getVoxClient();
  const [tab, setTab] = useState<FriendsTab>(initialTab);
  const [query, setQuery] = useState('');
  const [allUsers, setAllUsers] = useState<VoxUser[]>([]);
  const [following, setFollowing] = useState<VoxUser[]>([]);
  const [followers, setFollowers] = useState<VoxUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const users = await client.voxListUsers(token, query.trim()).catch(() => [] as VoxUser[]);
      setAllUsers(users);
      if (currentUser && token) {
        const [fIng, fErs] = await Promise.all([
          client.voxListFollowing(token, currentUser.id).catch(() => [] as VoxUser[]),
          client.voxListFollowers(token, currentUser.id).catch(() => [] as VoxUser[]),
        ]);
        setFollowing(fIng);
        setFollowers(fErs);
      } else {
        setFollowing([]);
        setFollowers([]);
      }
    } finally {
      setLoading(false);
    }
  }, [client, currentUser, query, token]);

  useEffect(() => {
    const t = window.setTimeout(loadAll, 150);
    return () => window.clearTimeout(t);
  }, [loadAll]);

  const handleToggleFollow = async (target: VoxUser) => {
    if (!currentUser || !token) {
      onRequireAuth();
      return;
    }
    setBusyId(target.id);
    try {
      const isFollowing = await client.voxToggleFollow(token, target.id);
      onToast(
        isFollowing
          ? `Vous suivez maintenant ${target.displayName}.`
          : `Vous ne suivez plus ${target.displayName}.`
      );
      await loadAll();
      onRefreshSocial();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action impossible.');
    } finally {
      setBusyId(null);
    }
  };

  const { nearbyUsers, farUsers } = useMemo(() => {
    const meId = currentUser?.id;
    const myCountry = (currentUser?.country ?? '').trim().toLowerCase();
    const myLang = (currentUser?.language ?? '').trim().toLowerCase();

    const candidates = allUsers.filter((u) => u.id !== meId && !u.isFollowing);
    const nearby: VoxUser[] = [];
    const far: VoxUser[] = [];
    for (const u of candidates) {
      const c = (u.country ?? '').trim().toLowerCase();
      const l = (u.language ?? '').trim().toLowerCase();
      if ((myCountry && c && c === myCountry) || (myLang && l && l === myLang)) {
        nearby.push(u);
      } else {
        far.push(u);
      }
    }
    return { nearbyUsers: nearby, farUsers: far };
  }, [allUsers, currentUser?.country, currentUser?.id, currentUser?.language]);

  const renderUserCard = (u: VoxUser, tagLabel?: string) => (
    <div key={u.id} className="resono-person-card">
      <button type="button" className="resono-person-info" onClick={() => onOpenAuthor(u.id)}>
        <VoxAvatar name={u.displayName} avatarPath={u.avatarPath} size={46} />
        <div className="resono-person-meta">
          <strong>{u.displayName}</strong>
          <span>@{u.handle}</span>
          <small>
            {u.country ? u.country : 'International'}
            {u.language ? ` · ${u.language}` : ''}
            {tagLabel ? ` · ${tagLabel}` : ''}
          </small>
        </div>
      </button>

      <div className="resono-person-actions">
        <button
          type="button"
          className={u.isFollowing ? 'vox-m-cta-secondary vox-m-cta-sm' : 'vox-m-cta-primary vox-m-cta-sm'}
          disabled={busyId === u.id}
          onClick={() => handleToggleFollow(u)}
        >
          {u.isFollowing ? (
            <>
              <UserMinus size={14} /> Ami
            </>
          ) : (
            <>
              <UserPlus size={14} /> Ajouter
            </>
          )}
        </button>
        {currentUser && currentUser.id !== u.id && (
          <button
            type="button"
            className="vox-m-icon-btn"
            onClick={() => onStartDmWith(u.id)}
            aria-label={`Écrire à ${u.displayName}`}
            title="Message"
          >
            <MessageCircle size={16} />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="resono-community-page vox-page-enter">
      <div className="resono-community-header">
        <div>
          <h1>
            <Users size={22} /> Amis & abonnements
          </h1>
          <p>Retrouvez vos amis, les personnes suivies et découvrez des profils proches ou à l’international.</p>
        </div>
      </div>

      <div className="resono-community-search">
        <Search size={15} />
        <input
          type="search"
          placeholder="Rechercher un ami par nom, pseudo ou pays…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="vox-tabs-bar">
        <button
          type="button"
          className={`vox-tab ${tab === 'suggestions' ? 'active' : ''}`}
          onClick={() => setTab('suggestions')}
        >
          <UserPlus size={14} /> Suggestions ({nearbyUsers.length + farUsers.length})
        </button>
        <button
          type="button"
          className={`vox-tab ${tab === 'following' ? 'active' : ''}`}
          onClick={() => setTab('following')}
        >
          <UserCheck size={14} /> Mes amis / suivis ({following.length})
        </button>
        <button
          type="button"
          className={`vox-tab ${tab === 'followers' ? 'active' : ''}`}
          onClick={() => setTab('followers')}
        >
          <Users size={14} /> Abonnés ({followers.length})
        </button>
      </div>

      {loading ? (
        <div className="vox-skeleton" style={{ height: 140, borderRadius: 16 }} />
      ) : tab === 'suggestions' ? (
        nearbyUsers.length === 0 && farUsers.length === 0 ? (
          <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
            <VoxEmptyIllustration label="Aucun autre compte inscrit pour le moment. Les nouveaux membres apparaîtront ici dès leur inscription." />
          </div>
        ) : (
          <div className="resono-community-sections">
            {nearbyUsers.length > 0 && (
              <section className="resono-community-section">
                <h2>
                  <MapPin size={16} /> Proches de vous
                </h2>
                <div className="resono-person-list">{nearbyUsers.map((u) => renderUserCard(u, 'Proche'))}</div>
              </section>
            )}
            {farUsers.length > 0 && (
              <section className="resono-community-section">
                <h2>
                  <Globe2 size={16} /> À découvrir ailleurs dans le monde
                </h2>
                <div className="resono-person-list">{farUsers.map((u) => renderUserCard(u))}</div>
              </section>
            )}
          </div>
        )
      ) : tab === 'following' ? (
        !currentUser ? (
          <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
            <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
              Connectez-vous pour voir la liste de vos amis et des personnes que vous suivez.
            </p>
            <button type="button" className="vox-m-cta-primary" onClick={onRequireAuth}>
              Se connecter
            </button>
          </div>
        ) : following.length === 0 ? (
          <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
            <VoxEmptyIllustration label="Vous ne suivez encore personne. Ouvrez l’onglet Suggestions pour ajouter vos premiers amis." />
          </div>
        ) : (
          <div className="resono-person-list">{following.map((u) => renderUserCard(u))}</div>
        )
      ) : !currentUser ? (
        <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
          <button type="button" className="vox-m-cta-primary" onClick={onRequireAuth}>
            Se connecter pour voir vos abonnés
          </button>
        </div>
      ) : followers.length === 0 ? (
        <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
          <VoxEmptyIllustration label="Aucun abonné pour le moment." />
        </div>
      ) : (
        <div className="resono-person-list">{followers.map((u) => renderUserCard(u))}</div>
      )}
    </div>
  );
};

// ==================== GROUPES ====================

interface VoxGroupsPageProps {
  currentUser: VoxUser | null;
  onOpenAuthor: (userId: string) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export const VoxGroupsPage: React.FC<VoxGroupsPageProps> = ({
  currentUser,
  onOpenAuthor,
  onRequireAuth,
  onToast,
}) => {
  const [groups, setGroups] = useState<VoxGroup[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<VoxGroup | null>(null);
  const [groupPosts, setGroupPosts] = useState<VoxGroupPost[]>([]);
  const [postText, setPostText] = useState('');
  const [posting, setPosting] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>(VOX_CATEGORIES[0]);
  const [newDesc, setNewDesc] = useState('');
  const [newPrivacy, setNewPrivacy] = useState<'public' | 'private'>('public');

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const list = await communityClient.listGroups(query);
      setGroups(list);
      setSelectedGroup((prev) => (prev ? list.find((g) => g.id === prev.id) ?? null : null));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = window.setTimeout(loadGroups, 150);
    return () => window.clearTimeout(t);
  }, [loadGroups]);

  const openGroup = async (grp: VoxGroup) => {
    setSelectedGroup(grp);
    try {
      setGroupPosts(await communityClient.listGroupPosts(grp.id));
    } catch {
      setGroupPosts([]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const created = await communityClient.createGroup({
        name: newName,
        description: newDesc,
        category: newCategory,
        privacy: newPrivacy,
      });
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
      onToast(`Groupe « ${created.name} » créé.`);
      await loadGroups();
      openGroup(created);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Création impossible.');
    }
  };

  const handleToggleJoin = async (grp: VoxGroup) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await communityClient.toggleGroupMembership(grp.id);
      onToast(res.isMember ? `Vous avez rejoint « ${grp.name} ».` : `Vous avez quitté « ${grp.name} ».`);
      await loadGroups();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action impossible.');
    }
  };

  const handlePublishInGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !postText.trim()) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setPosting(true);
    try {
      await communityClient.createGroupPost(selectedGroup.id, postText.trim());
      setPostText('');
      setGroupPosts(await communityClient.listGroupPosts(selectedGroup.id));
      await loadGroups();
      onToast('Publication ajoutée au groupe.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Publication impossible.');
    } finally {
      setPosting(false);
    }
  };

  if (selectedGroup) {
    return (
      <div className="resono-community-page vox-page-enter">
        <button type="button" className="vox-m-cta-secondary vox-m-cta-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setSelectedGroup(null)}>
          <ArrowLeft size={14} /> Tous les groupes
        </button>

        <div className="glass-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 21, display: 'flex', alignItems: 'center', gap: 8 }}>
                {selectedGroup.privacy === 'private' && <Lock size={16} />}
                {selectedGroup.name}
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                {selectedGroup.description || 'Groupe communautaire RESONO'}
              </p>
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                {selectedGroup.category} · {selectedGroup.membersCount} membre{selectedGroup.membersCount > 1 ? 's' : ''} · {selectedGroup.postsCount} publication{selectedGroup.postsCount > 1 ? 's' : ''}
              </div>
            </div>
            <button
              type="button"
              className={selectedGroup.isMember ? 'vox-m-cta-secondary vox-m-cta-sm' : 'vox-m-cta-primary vox-m-cta-sm'}
              onClick={() => handleToggleJoin(selectedGroup)}
            >
              {selectedGroup.isMember ? 'Membre · Quitter' : 'Rejoindre'}
            </button>
          </div>
        </div>

        {selectedGroup.isMember && (
          <form className="glass-card resono-community-compose" onSubmit={handlePublishInGroup}>
            <textarea
              rows={2}
              placeholder={`Publier dans ${selectedGroup.name}…`}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
            />
            <button type="submit" className="vox-m-cta-primary vox-m-cta-sm" disabled={posting || !postText.trim()}>
              <Send size={14} /> Publier
            </button>
          </form>
        )}

        <div className="resono-community-posts">
          {groupPosts.length === 0 ? (
            <div className="glass-card" style={{ padding: 26, textAlign: 'center' }}>
              <VoxEmptyIllustration
                label={
                  selectedGroup.privacy === 'private' && !selectedGroup.isMember
                    ? 'Ce groupe est privé. Rejoignez-le pour voir ses publications.'
                    : 'Aucune publication dans ce groupe pour le moment.'
                }
              />
            </div>
          ) : (
            groupPosts.map((gp) => (
              <article key={gp.id} className="glass-card resono-community-post-card">
                <div className="resono-community-post-head">
                  <button
                    type="button"
                    className="resono-person-info"
                    onClick={() => onOpenAuthor(gp.authorId)}
                  >
                    <VoxAvatar name={gp.author?.displayName ?? 'R'} avatarPath={gp.author?.avatarPath} size={36} />
                    <div className="resono-person-meta">
                      <strong>{gp.author?.displayName ?? 'Membre'}</strong>
                      <small>{formatDateRelative(gp.createdAt)}</small>
                    </div>
                  </button>
                </div>
                <p className="resono-community-post-body">{gp.body}</p>
              </article>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="resono-community-page vox-page-enter">
      <div className="resono-community-header">
        <div>
          <h1>
            <UsersRound size={22} /> Groupes
          </h1>
          <p>Explorez les groupes et les publications partagées par leurs membres.</p>
        </div>
        <button
          type="button"
          className="vox-m-cta-primary vox-m-cta-sm"
          onClick={() => (currentUser ? setShowCreate((v) => !v) : onRequireAuth())}
        >
          <Plus size={15} /> Créer un groupe
        </button>
      </div>

      {showCreate && (
        <form className="glass-card resono-community-form" onSubmit={handleCreate}>
          <input
            type="text"
            placeholder="Nom du groupe"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <div className="resono-community-form-row">
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
              {VOX_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={newPrivacy} onChange={(e) => setNewPrivacy(e.target.value === 'private' ? 'private' : 'public')}>
              <option value="public">Public</option>
              <option value="private">Privé</option>
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Description du groupe (thème, règles…)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="vox-m-cta-secondary vox-m-cta-sm" onClick={() => setShowCreate(false)}>
              Annuler
            </button>
            <button type="submit" className="vox-m-cta-primary vox-m-cta-sm">
              Créer
            </button>
          </div>
        </form>
      )}

      <div className="resono-community-search">
        <Search size={15} />
        <input
          type="search"
          placeholder="Rechercher un groupe…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="vox-skeleton" style={{ height: 140, borderRadius: 16 }} />
      ) : groups.length === 0 ? (
        <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
          <VoxEmptyIllustration label="Aucun groupe créé pour le moment. Créez le premier groupe RESONO !" />
        </div>
      ) : (
        <div className="resono-entity-grid">
          {groups.map((grp) => (
            <div key={grp.id} className="glass-card resono-entity-card">
              <div className="resono-entity-card-top">
                <div className="resono-entity-icon">
                  {grp.privacy === 'private' ? <Lock size={18} /> : <UsersRound size={18} />}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong>{grp.name}</strong>
                  <small>
                    {grp.category} · {grp.membersCount} membre{grp.membersCount > 1 ? 's' : ''} · {grp.postsCount} pub.
                  </small>
                </div>
              </div>
              {grp.description && <p className="resono-entity-desc">{grp.description}</p>}
              <div className="resono-entity-actions">
                <button type="button" className="vox-m-cta-primary vox-m-cta-sm" onClick={() => openGroup(grp)}>
                  Voir les publications
                </button>
                <button type="button" className="vox-m-cta-secondary vox-m-cta-sm" onClick={() => handleToggleJoin(grp)}>
                  {grp.isMember ? 'Quitter' : 'Rejoindre'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== PAGES ====================

interface VoxPagesDirectoryPageProps {
  currentUser: VoxUser | null;
  initialOnlyFollowed?: boolean;
  onOpenAuthor: (userId: string) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export const VoxPagesDirectoryPage: React.FC<VoxPagesDirectoryPageProps> = ({
  currentUser,
  initialOnlyFollowed = false,
  onOpenAuthor,
  onRequireAuth,
  onToast,
}) => {
  const [pages, setPages] = useState<VoxPageEntity[]>([]);
  const [onlyFollowed, setOnlyFollowed] = useState(initialOnlyFollowed);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedPage, setSelectedPage] = useState<VoxPageEntity | null>(null);
  const [pagePosts, setPagePosts] = useState<VoxPagePost[]>([]);
  const [postText, setPostText] = useState('');

  useEffect(() => {
    setOnlyFollowed(initialOnlyFollowed);
  }, [initialOnlyFollowed]);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>(VOX_CATEGORIES[0]);
  const [newDesc, setNewDesc] = useState('');

  const loadPages = useCallback(async () => {
    setLoading(true);
    try {
      const list = await communityClient.listPages(query, onlyFollowed);
      setPages(list);
      setSelectedPage((prev) => (prev ? list.find((p) => p.id === prev.id) ?? null : null));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [onlyFollowed, query]);

  useEffect(() => {
    const t = window.setTimeout(loadPages, 150);
    return () => window.clearTimeout(t);
  }, [loadPages]);

  const openPage = async (pg: VoxPageEntity) => {
    setSelectedPage(pg);
    try {
      setPagePosts(await communityClient.listPagePosts(pg.id));
    } catch {
      setPagePosts([]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const created = await communityClient.createPage({
        name: newName,
        category: newCategory,
        description: newDesc,
      });
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
      onToast(`Page « ${created.name} » créée.`);
      await loadPages();
      openPage(created);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Création impossible.');
    }
  };

  const handleToggleFollow = async (pg: VoxPageEntity) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await communityClient.togglePageFollow(pg.id);
      onToast(res.isFollowing ? `Vous suivez « ${pg.name} ».` : `Vous ne suivez plus « ${pg.name} ».`);
      await loadPages();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action impossible.');
    }
  };

  const handlePublishOnPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPage || !postText.trim()) return;
    try {
      await communityClient.createPagePost(selectedPage.id, postText.trim());
      setPostText('');
      setPagePosts(await communityClient.listPagePosts(selectedPage.id));
      await loadPages();
      onToast('Actualité publiée sur la page.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Publication impossible.');
    }
  };

  if (selectedPage) {
    const isOwner = currentUser?.id === selectedPage.creatorId;
    return (
      <div className="resono-community-page vox-page-enter">
        <button type="button" className="vox-m-cta-secondary vox-m-cta-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setSelectedPage(null)}>
          <ArrowLeft size={14} /> Toutes les pages
        </button>

        <div className="glass-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 21 }}>{selectedPage.name}</h1>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                {selectedPage.description || 'Page publique RESONO'}
              </p>
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                {selectedPage.category} · {selectedPage.followersCount} abonné{selectedPage.followersCount > 1 ? 's' : ''}
              </div>
            </div>
            <button
              type="button"
              className={selectedPage.isFollowing ? 'vox-m-cta-secondary vox-m-cta-sm' : 'vox-m-cta-primary vox-m-cta-sm'}
              onClick={() => handleToggleFollow(selectedPage)}
            >
              {selectedPage.isFollowing ? 'Suivie' : 'Suivre'}
            </button>
          </div>
        </div>

        {isOwner && (
          <form className="glass-card resono-community-compose" onSubmit={handlePublishOnPage}>
            <textarea
              rows={2}
              placeholder={`Publier une actualité sur ${selectedPage.name}…`}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
            />
            <button type="submit" className="vox-m-cta-primary vox-m-cta-sm" disabled={!postText.trim()}>
              <Send size={14} /> Publier
            </button>
          </form>
        )}

        <div className="resono-community-posts">
          {pagePosts.length === 0 ? (
            <div className="glass-card" style={{ padding: 26, textAlign: 'center' }}>
              <VoxEmptyIllustration label="Aucune actualité publiée sur cette page pour le moment." />
            </div>
          ) : (
            pagePosts.map((pp) => (
              <article key={pp.id} className="glass-card resono-community-post-card">
                <div className="resono-community-post-head">
                  <button type="button" className="resono-person-info" onClick={() => onOpenAuthor(pp.authorId)}>
                    <VoxAvatar name={pp.author?.displayName ?? 'R'} avatarPath={pp.author?.avatarPath} size={36} />
                    <div className="resono-person-meta">
                      <strong>{selectedPage.name}</strong>
                      <small>{formatDateRelative(pp.createdAt)}</small>
                    </div>
                  </button>
                </div>
                <p className="resono-community-post-body">{pp.body}</p>
              </article>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="resono-community-page vox-page-enter">
      <div className="resono-community-header">
        <div>
          <h1>
            <Flag size={22} /> Pages
          </h1>
          <p>Suivez des médias, artistes, associations et créateurs sur RESONO.</p>
        </div>
        <button
          type="button"
          className="vox-m-cta-primary vox-m-cta-sm"
          onClick={() => (currentUser ? setShowCreate((v) => !v) : onRequireAuth())}
        >
          <Plus size={15} /> Créer une page
        </button>
      </div>

      {showCreate && (
        <form className="glass-card resono-community-form" onSubmit={handleCreate}>
          <input
            type="text"
            placeholder="Nom de la page"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
            {VOX_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <textarea
            rows={2}
            placeholder="Description de la page…"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="vox-m-cta-secondary vox-m-cta-sm" onClick={() => setShowCreate(false)}>
              Annuler
            </button>
            <button type="submit" className="vox-m-cta-primary vox-m-cta-sm">
              Créer
            </button>
          </div>
        </form>
      )}

      <div className="vox-tabs-bar">
        <button type="button" className={`vox-tab ${!onlyFollowed ? 'active' : ''}`} onClick={() => setOnlyFollowed(false)}>
          Toutes les pages
        </button>
        <button type="button" className={`vox-tab ${onlyFollowed ? 'active' : ''}`} onClick={() => setOnlyFollowed(true)}>
          Pages que je suis
        </button>
      </div>

      <div className="resono-community-search">
        <Search size={15} />
        <input
          type="search"
          placeholder="Rechercher une page…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="vox-skeleton" style={{ height: 140, borderRadius: 16 }} />
      ) : pages.length === 0 ? (
        <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
          <VoxEmptyIllustration
            label={
              onlyFollowed
                ? 'Vous ne suivez encore aucune page.'
                : 'Aucune page créée pour le moment. Créez la première page RESONO !'
            }
          />
        </div>
      ) : (
        <div className="resono-entity-grid">
          {pages.map((pg) => (
            <div key={pg.id} className="glass-card resono-entity-card">
              <div className="resono-entity-card-top">
                <div className="resono-entity-icon">
                  <Flag size={18} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong>{pg.name}</strong>
                  <small>
                    {pg.category} · {pg.followersCount} abonné{pg.followersCount > 1 ? 's' : ''}
                  </small>
                </div>
              </div>
              {pg.description && <p className="resono-entity-desc">{pg.description}</p>}
              <div className="resono-entity-actions">
                <button type="button" className="vox-m-cta-primary vox-m-cta-sm" onClick={() => openPage(pg)}>
                  Ouvrir la page
                </button>
                <button type="button" className="vox-m-cta-secondary vox-m-cta-sm" onClick={() => handleToggleFollow(pg)}>
                  {pg.isFollowing ? 'Suivie' : 'Suivre'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

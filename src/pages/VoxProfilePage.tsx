import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Edit3,
  Globe,
  ListMusic,
  MapPin,
  MessageSquare,
  Play,
  Plus,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { Playlist } from '../types/audio';
import type { VoxCollection, VoxConversation, VoxPost, VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { formatDurationLong, getVoxMediaUrl } from '../utils/format';
import { VoxAvatar, VoxEmptyIllustration } from '../components/VoxGraphics';
import { VoxPostCard } from '../components/VoxPostCard';

interface VoxProfilePageProps {
  profileUserId: string | null;
  initialTab?: ProfileTab;
  currentUser: VoxUser | null;
  token: string | null;
  playlists: Playlist[];
  collections: VoxCollection[];
  conversations: VoxConversation[];
  socialAudioActiveId: string | null;
  socialAudioPlaying: boolean;
  socialAudioTime: number;
  socialAudioDuration: number;
  onToggleSocialAudio: (post: VoxPost) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onStartDmWith: (userId: string) => Promise<void>;
  onOpenPlaylist: (playlistId: string) => void;
  onProfileUpdated: (updated: VoxUser) => void;
  onPostMutated: () => void;
  onToast: (msg: string) => void;
}

type ProfileTab = 'posts' | 'photos' | 'posters' | 'audios' | 'favorites' | 'playlists';

export const VoxProfilePage: React.FC<VoxProfilePageProps> = ({
  profileUserId,
  initialTab = 'posts',
  currentUser,
  token,
  playlists,
  collections,
  conversations,
  socialAudioActiveId,
  socialAudioPlaying,
  socialAudioTime,
  socialAudioDuration,
  onToggleSocialAudio,
  onOpenAuthor,
  onOpenAuth,
  onStartDmWith,
  onOpenPlaylist,
  onProfileUpdated,
  onPostMutated,
  onToast,
}) => {
  const client = getVoxClient();
  const targetId = profileUserId ?? currentUser?.id ?? null;

  const [profile, setProfile] = useState<VoxUser | null>(null);
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [posts, setPosts] = useState<VoxPost[]>([]);
  const [savedPosts, setSavedPosts] = useState<VoxPost[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('');
  const [newCollectionName, setNewCollectionName] = useState('');

  // Édition de profil
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [editLang, setEditLang] = useState('fr');
  const [editAvatar, setEditAvatar] = useState<string | null>(null);
  const [editCover, setEditCover] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = async () => {
    if (!targetId) {
      setProfile(null);
      setPosts([]);
      return;
    }
    const [u, authorPosts] = await Promise.all([
      client.voxGetUser(token, targetId),
      client.voxListFeed(token, { tab: 'world', authorId: targetId, status: 'published' }),
    ]);
    setProfile(u);
    setPosts(authorPosts);

    if (token && currentUser && targetId === currentUser.id) {
      const fav = await client.voxGetCollectionPosts(token, selectedCollectionId || undefined);
      setSavedPosts(fav);
    }
  };

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, profileUserId]);

  useEffect(() => {
    loadData();
  }, [targetId, token, selectedCollectionId]);

  if (!targetId || !profile) {
    return (
      <div className="vox-feed-column">
        <div className="glass-card" style={{ padding: 42, textAlign: 'center' }}>
          <VoxEmptyIllustration label="Connectez-vous ou sélectionnez un créateur pour consulter son profil VOX." />
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 16 }}>
            <button className="btn btn-primary" onClick={() => onOpenAuth('register')}>
              <UserPlus size={15} /> Créer un compte
            </button>
            <button className="btn" onClick={() => onOpenAuth('login')}>
              Connexion
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isMe = currentUser?.id === profile.id;
  const coverUrl = getVoxMediaUrl(profile.coverPath);

  const readDataUrl = (file: File): Promise<string> =>
    new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsDataURL(file);
    });

  const filteredPosts = posts.filter((p) => {
    if (tab === 'posts') return true;
    if (tab === 'photos') return p.kind === 'photo' || p.kind === 'multi_photo' || Boolean(p.media.images?.length);
    if (tab === 'posters') return p.kind === 'poster' || Boolean(p.media.poster?.path);
    if (tab === 'audios') return p.kind === 'audio' || Boolean(p.media.audio?.path);
    return true;
  });

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* En-tête de profil avec couverture facultative */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div
          style={{
            height: 175,
            background: coverUrl
              ? `url(${coverUrl}) center/cover no-repeat`
              : 'linear-gradient(135deg, #12121D, #852BFF 55%, #315BFF 85%, #20D9FF)',
            position: 'relative',
          }}
        />
        <div style={{ padding: '0 22px 20px', marginTop: -38 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <VoxAvatar name={profile.displayName} avatarPath={profile.avatarPath} size={84} />
            <div style={{ display: 'flex', gap: 8, paddingTop: 44 }}>
              {isMe ? (
                <button
                  className="btn"
                  onClick={() => {
                    setEditName(profile.displayName);
                    setEditBio(profile.bio);
                    setEditCountry(profile.country);
                    setEditLang(profile.language);
                    setEditAvatar(null);
                    setEditCover(null);
                    setEditing(true);
                  }}
                >
                  <Edit3 size={14} /> Modifier le profil
                </button>
              ) : (
                <>
                  <button
                    className={`btn ${profile.isFollowing ? '' : 'btn-primary'}`}
                    onClick={async () => {
                      if (!token) return onOpenAuth('login');
                      await client.voxToggleFollow(token, profile.id);
                      await loadData();
                    }}
                  >
                    {profile.isFollowing ? <UserCheck size={14} /> : <UserPlus size={14} />}
                    {profile.isFollowing ? 'Abonné' : 'Suivre'}
                  </button>
                  <button
                    className="btn"
                    onClick={() => (token ? onStartDmWith(profile.id) : onOpenAuth('login'))}
                  >
                    <MessageSquare size={14} /> Message
                  </button>
                </>
              )}
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{profile.displayName}</h1>
            <div style={{ fontSize: 13.5, color: '#20D9FF' }}>@{profile.handle}</div>
            {profile.bio && (
              <p style={{ margin: '8px 0', fontSize: 14, color: '#FFFFFF' }}>{profile.bio}</p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12.5, color: '#A5A5B8', marginTop: 8 }}>
              {profile.country && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={13} /> {profile.country}
                </span>
              )}
              {profile.language && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Globe size={13} /> {profile.language.toUpperCase()}
                </span>
              )}
              <span>
                <strong style={{ color: '#fff' }}>{profile.followersCount ?? 0}</strong> abonnés
              </span>
              <span>
                <strong style={{ color: '#fff' }}>{profile.followingCount ?? 0}</strong> abonnements
              </span>
              <span>
                <strong style={{ color: '#fff' }}>{profile.postsCount ?? posts.length}</strong> publications
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Onglets du profil */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            { id: 'posts', label: 'Publications' },
            { id: 'photos', label: 'Photos' },
            { id: 'posters', label: 'Posters' },
            { id: 'audios', label: 'Audios' },
            ...(isMe ? [{ id: 'favorites', label: 'Favoris & Collections' }, { id: 'playlists', label: 'Playlists' }] : []),
          ] as { id: ProfileTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            className={`btn ${tab === t.id ? 'btn-primary' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Contenu par onglet */}
      {tab === 'favorites' && isMe ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="glass-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <Bookmark size={15} color="#20D9FF" />
              <button
                className={`btn ${!selectedCollectionId ? 'btn-primary' : ''}`}
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={() => setSelectedCollectionId('')}
              >
                Tout ({savedPosts.length})
              </button>
              {collections.map((c) => (
                <button
                  key={c.id}
                  className={`btn ${selectedCollectionId === c.id ? 'btn-primary' : ''}`}
                  style={{ padding: '5px 11px', fontSize: 12 }}
                  onClick={() => setSelectedCollectionId(c.id)}
                >
                  {c.name} ({c.itemsCount})
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="select-input"
                placeholder="Nouvelle collection…"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
              />
              <button
                className="btn"
                disabled={!newCollectionName.trim() || !token}
                onClick={async () => {
                  if (!token) return;
                  await client.voxCreateCollection(token, newCollectionName);
                  setNewCollectionName('');
                  onPostMutated();
                }}
              >
                <Plus size={14} /> Créer
              </button>
            </div>
          </div>

          {savedPosts.length === 0 ? (
            <div className="glass-card" style={{ padding: 36, textAlign: 'center' }}>
              <VoxEmptyIllustration label="Aucun élément enregistré dans cette collection." />
            </div>
          ) : (
            savedPosts.map((p) => (
              <VoxPostCard
                key={p.id}
                post={p}
                currentUser={currentUser}
                token={token}
                socialAudioActiveId={socialAudioActiveId}
                socialAudioPlaying={socialAudioPlaying}
                socialAudioTime={socialAudioTime}
                socialAudioDuration={socialAudioDuration}
                collections={collections}
                conversations={conversations}
                onToggleSocialAudio={onToggleSocialAudio}
                onOpenAuthor={onOpenAuthor}
                onRequireAuth={() => onOpenAuth('login')}
                onPostMutated={() => {
                  loadData();
                  onPostMutated();
                }}
                onToast={onToast}
              />
            ))
          )}
        </div>
      ) : tab === 'playlists' && isMe ? (
        <div className="grid-cards">
          {playlists
            .filter((pl) => pl.trackCount > 0 || pl.kind === 'custom')
            .map((pl) => (
              <div
                key={pl.id}
                className="glass-card interactive-card"
                style={{ padding: 15, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                onClick={() => onOpenPlaylist(pl.id)}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{pl.name}</div>
                  <div style={{ fontSize: 12, color: '#A5A5B8' }}>
                    {pl.trackCount} pistes · {formatDurationLong(pl.totalDurationSec)}
                  </div>
                </div>
                <ListMusic size={20} color="#20D9FF" />
              </div>
            ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="glass-card" style={{ padding: 36, textAlign: 'center' }}>
          <VoxEmptyIllustration label="Aucune publication dans cet onglet." />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filteredPosts.map((p) => (
            <VoxPostCard
              key={p.id}
              post={p}
              currentUser={currentUser}
              token={token}
              socialAudioActiveId={socialAudioActiveId}
              socialAudioPlaying={socialAudioPlaying}
              socialAudioTime={socialAudioTime}
              socialAudioDuration={socialAudioDuration}
              collections={collections}
              conversations={conversations}
              onToggleSocialAudio={onToggleSocialAudio}
              onOpenAuthor={onOpenAuthor}
              onRequireAuth={() => onOpenAuth('login')}
              onPostMutated={() => {
                loadData();
                onPostMutated();
              }}
              onToast={onToast}
            />
          ))}
        </div>
      )}

      {/* Modale d'édition du profil */}
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(false)}>
          <div className="modal-panel" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Modifier mon profil VOX</h3>
              <button className="btn btn-icon btn-ghost" onClick={() => setEditing(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn" onClick={() => avatarInputRef.current?.click()}>
                  <Camera size={14} /> Changer la photo de profil
                </button>
                <button className="btn" onClick={() => coverInputRef.current?.click()}>
                  <Camera size={14} /> Changer la couverture
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setEditAvatar(await readDataUrl(f));
                  }}
                />
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setEditCover(await readDataUrl(f));
                  }}
                />
              </div>
              <input
                className="select-input"
                placeholder="Nom affiché"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
              <textarea
                className="select-input"
                rows={3}
                placeholder="Biographie"
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  className="select-input"
                  placeholder="Pays"
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value)}
                />
                <select
                  className="select-input"
                  value={editLang}
                  onChange={(e) => setEditLang(e.target.value)}
                >
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                  <option value="ar">العربية</option>
                  <option value="es">Español</option>
                  <option value="de">Deutsch</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button className="btn" onClick={() => setEditing(false)}>
                  Annuler
                </button>
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    if (!token) return;
                    const updated = await client.voxUpdateProfile(token, {
                      displayName: editName,
                      bio: editBio,
                      country: editCountry,
                      language: editLang,
                      avatarBase64: editAvatar,
                      coverBase64: editCover,
                    });
                    onProfileUpdated(updated);
                    setProfile(updated);
                    setEditing(false);
                    onToast('Profil mis à jour.');
                  }}
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

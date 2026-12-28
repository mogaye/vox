import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  ChevronDown,
  Hash,
  Heart,
  HelpCircle,
  MessageCircle,
  Repeat2,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  VoxCollection,
  VoxConversation,
  VoxPersonalStats,
  VoxPost,
  VoxUser,
} from '../types/vox';
import { getVoxClient } from '../api/client';
import { VoxPostCard } from '../components/VoxPostCard';
import { VoxEmptyIllustration } from '../components/VoxGraphics';

// ---- VAGUE : Page dédiée à un #hashtag (/tag/:nom) ----
export const VoxTagPage: React.FC<{
  tag: string;
  currentUser: VoxUser | null;
  token: string | null;
  webUrl: string | null;
  socialAudioActiveId: string | null;
  socialAudioPlaying: boolean;
  socialAudioTime: number;
  socialAudioDuration: number;
  collections: VoxCollection[];
  conversations: VoxConversation[];
  onToggleSocialAudio: (post: VoxPost) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenHandle: (handle: string) => void;
  onOpenTag: (tag: string) => void;
  onOpenPost: (postId: string) => void;
  onEditPost: (post: VoxPost) => void;
  onRequireAuth: () => void;
  onPostMutated: () => Promise<void>;
  onToast: (msg: string) => void;
  onBack: () => void;
}> = ({
  tag,
  currentUser,
  token,
  webUrl,
  socialAudioActiveId,
  socialAudioPlaying,
  socialAudioTime,
  socialAudioDuration,
  collections,
  conversations,
  onToggleSocialAudio,
  onOpenAuthor,
  onOpenHandle,
  onOpenTag,
  onOpenPost,
  onEditPost,
  onRequireAuth,
  onPostMutated,
  onToast,
  onBack,
}) => {
  const client = getVoxClient();
  const [posts, setPosts] = useState<VoxPost[]>([]);
  const [loading, setLoading] = useState(true);

  const cleanTag = tag.replace(/^#/, '').toLowerCase();

  const load = async () => {
    setLoading(true);
    try {
      const all = await client.voxListFeed(token, { tab: 'world', query: cleanTag, status: 'published' });
      const exact = all.filter(
        (p) =>
          p.hashtags.includes(cleanTag) ||
          p.body.toLowerCase().includes(`#${cleanTag}`) ||
          (p.title ?? '').toLowerCase().includes(`#${cleanTag}`)
      );
      setPosts(exact.length > 0 ? exact : all);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [cleanTag, token]);

  return (
    <div className="vox-feed-column vox-page-enter">
      <div className="glass-card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" className="btn btn-icon" onClick={onBack} title="Retour">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Hash size={21} color="#20D9FF" /> {cleanTag}
            </h1>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {posts.length} publication{posts.length > 1 ? 's' : ''} associée{posts.length > 1 ? 's' : ''}
            </div>
          </div>
        </div>
        <button type="button" className="btn" onClick={() => onOpenTag(cleanTag)}>
          Actualiser
        </button>
      </div>

      {loading ? (
        <div className="vox-skeleton" style={{ height: 180 }} />
      ) : posts.length === 0 ? (
        <div className="glass-card" style={{ padding: 36, textAlign: 'center' }}>
          <VoxEmptyIllustration label={`Aucune publication pour #${cleanTag}.`} />
        </div>
      ) : (
        posts.map((p) => (
          <VoxPostCard
            key={p.id}
            post={p}
            currentUser={currentUser}
            token={token}
            webUrl={webUrl}
            socialAudioActiveId={socialAudioActiveId}
            socialAudioPlaying={socialAudioPlaying}
            socialAudioTime={socialAudioTime}
            socialAudioDuration={socialAudioDuration}
            collections={collections}
            conversations={conversations}
            onToggleSocialAudio={onToggleSocialAudio}
            onOpenAuthor={onOpenAuthor}
            onOpenHandle={onOpenHandle}
            onOpenTag={onOpenTag}
            onOpenPost={onOpenPost}
            onEditPost={onEditPost}
            onRequireAuth={onRequireAuth}
            onPostMutated={async () => {
              await load();
              await onPostMutated();
            }}
            onToast={onToast}
          />
        ))
      )}
    </div>
  );
};

// ---- OBSERVATOIRE : Statistiques personnelles (/statistiques) ----
export const VoxStatsPage: React.FC<{
  currentUser: VoxUser | null;
  token: string | null;
  onOpenPost: (postId: string) => void;
  onRequireAuth: () => void;
}> = ({ currentUser, token, onOpenPost, onRequireAuth }) => {
  const [stats, setStats] = useState<VoxPersonalStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getVoxClient()
      .voxGetPersonalStats(token)
      .then(setStats)
      .finally(() => setLoading(false));
  }, [token, currentUser?.id]);

  if (!currentUser || !token) {
    return (
      <div className="glass-card vox-page-enter" style={{ maxWidth: 560, margin: '24px auto', padding: 34, textAlign: 'center' }}>
        <VoxEmptyIllustration label="Connectez-vous pour consulter votre Observatoire de statistiques VOX." />
        <button type="button" className="btn btn-primary" style={{ marginTop: 14 }} onClick={onRequireAuth}>
          Connexion
        </button>
      </div>
    );
  }

  return (
    <div className="vox-page-enter" style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-card" style={{ padding: '18px 22px' }}>
        <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
          <BarChart3 size={22} color="#20D9FF" /> Observatoire — @{currentUser.handle}
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
          Performances réelles de vos publications, interactions et audience sur VOX.
        </p>
      </div>

      {loading || !stats ? (
        <div className="vox-skeleton" style={{ height: 180 }} />
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 12 }}>
            {[
              { label: 'Publications', value: stats.postsCount, sub: `${stats.draftsCount} brouillons`, icon: <BarChart3 size={16} color="#20D9FF" /> },
              { label: 'J’aime reçus', value: stats.totalLikesReceived, sub: 'Sur toutes vos publications', icon: <Heart size={16} color="#B44AFF" /> },
              { label: 'Commentaires reçus', value: stats.totalCommentsReceived, sub: 'Discussions & réponses', icon: <MessageCircle size={16} color="#315BFF" /> },
              { label: 'Partages VOX', value: stats.totalSharesReceived, sub: 'Reposts communautaires', icon: <Repeat2 size={16} color="#34d399" /> },
              { label: 'Abonnés', value: stats.followersCount, sub: `${stats.followingCount} abonnements`, icon: <Users size={16} color="#20D9FF" /> },
            ].map((k) => (
              <div key={k.label} className="glass-card stat-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{k.label}</span>
                  {k.icon}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>{k.value}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{k.sub}</div>
              </div>
            ))}
          </div>

          <div className="glass-card" style={{ padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Publications les plus engagées</h3>
            {stats.topPosts.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Publiez votre premier contenu pour suivre ses retours ici.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stats.topPosts.map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    className="nav-item"
                    style={{ justifyContent: 'space-between', padding: '10px 12px' }}
                    onClick={() => onOpenPost(tp.id)}
                  >
                    <span style={{ fontWeight: 600 }}>{tp.title}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {tp.likesCount} j’aime · {tp.commentsCount} com · {tp.sharesCount} partages
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

// ---- PARCHEMIN : Textes légaux & Confidentialité (/legal) ----
export const VoxLegalPage: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="vox-page-enter" style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
    <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={onBack}>
      <ArrowLeft size={14} /> Retour
    </button>
    <div className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 9 }}>
        <BookOpen size={21} color="#20D9FF" /> Confidentialité & Charte VOX (Parchemin)
      </h1>
      <section>
        <h3 style={{ margin: '0 0 6px' }}>1. Séparation stricte des fichiers locaux et des publications VOX</h3>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Vos dossiers et fichiers audio personnels analysés dans <strong>Mon Audio Local</strong> restent strictement sur votre appareil. Ils ne sont jamais téléversés ni publiés automatiquement sur VOX. Seuls les médias que vous choisissez explicitement de publier via l’éditeur VOX sont copiés dans l’espace social.
        </p>
      </section>
      <section>
        <h3 style={{ margin: '0 0 6px' }}>2. Données de compte & zéro compte caché</h3>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Aucun compte par défaut n’est pré-créé. Les mots de passe sont hachés localement avec sel cryptographique unique (`scrypt`). Vous contrôlez la visibilité de chaque publication (`Public`, `Abonnés` ou `Privé`) ainsi que les blocages et signalements.
        </p>
      </section>
    </div>
  </div>
);

// ---- PHARE : Centre d'aide (/aide) ----
export const VoxHelpPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [q, setQ] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    {
      title: 'Comment publier un texte, une photo, un poster ou un audio VOX ?',
      body: 'Cliquez sur « Publier sur VOX » dans le menu gauche ou dans la barre rapide en haut du fil Agora. Choisissez votre format, prévisualisez en temps réel puis publiez ou enregistrez en brouillon.',
    },
    {
      title: 'Comment accéder à ma bibliothèque audio personnelle sur l’appareil ?',
      body: 'Ouvrez la section secondaire « Mon Audio Local » dans la barre latérale gauche. Lorsque vous lancez un morceau local ou un audio VOX, le mini-lecteur flottant apparaît discrètement et reste déplaçable à l’écran.',
    },
    {
      title: 'Comment partager un lien vers une publication ou un profil ?',
      body: 'Chaque carte dispose d’un menu « Partager » ou « Copier le lien » qui produit une adresse HTTP directe (/p/… ou /u/…). Cliquer sur un #hashtag ou un @pseudo ouvre directement sa page dédiée.',
    },
    {
      title: 'Comment utiliser la version Web sur mobile ou navigateur ?',
      body: 'Lorsque VOX Desktop fonctionne, l’application sert également la version Web responsive sur le réseau local (visible dans Paramètres et dans le panneau droit du fil). Vous pouvez aussi lancer « npm run web ».',
    },
  ].filter((f) => !q.trim() || `${f.title} ${f.body}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="vox-page-enter" style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={onBack}>
        <ArrowLeft size={14} /> Retour
      </button>
      <div className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 9 }}>
          <HelpCircle size={21} color="#20D9FF" /> Centre d’aide VOX (Phare)
        </h1>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={15} color="#A5A5B8" style={{ position: 'absolute', left: 12 }} />
          <input
            className="search-input"
            placeholder="Rechercher une question…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {faqs.map((item, idx) => (
          <div
            key={item.title}
            style={{
              borderRadius: 14,
              border: '1px solid var(--border-subtle)',
              background: 'rgba(255,255,255,0.03)',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 14px',
                background: 'none',
                border: 'none',
                fontWeight: 700,
                textAlign: 'left',
              }}
            >
              <span>{item.title}</span>
              <ChevronDown
                size={16}
                style={{ transform: openIdx === idx ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s ease' }}
              />
            </button>
            {openIdx === idx && (
              <div style={{ padding: '0 14px 14px', fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {item.body}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ---- OASIS : Page introuvable ----
export const VoxNotFoundPage: React.FC<{ onGoHome: () => void }> = ({ onGoHome }) => (
  <div className="glass-card vox-page-enter" style={{ maxWidth: 560, margin: '40px auto', padding: 38, textAlign: 'center' }}>
    <ShieldCheck size={38} color="#20D9FF" style={{ margin: '0 auto 12px' }} />
    <h1 style={{ margin: '0 0 8px', fontSize: 22 }}>Page introuvable (Oasis)</h1>
    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>
      Le lien demandé n’existe pas ou n’est plus disponible sur cette instance VOX.
    </p>
    <button type="button" className="btn btn-primary" style={{ marginTop: 18 }} onClick={onGoHome}>
      Revenir au fil d’actualité VOX
    </button>
  </div>
);

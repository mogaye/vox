import type { AppPage } from '../types/audio';

export interface VoxRouteState {
  page: AppPage;
  postId?: string | null;
  profileHandle?: string | null;
  profileUserId?: string | null;
  tagName?: string | null;
  conversationId?: string | null;
  searchQuery?: string;
}

const LOCAL_PAGE_TO_PATH: Partial<Record<AppPage, string>> = {
  home: '/audio',
  all: '/audio/tous',
  playlists: '/audio/playlists',
  categories: '/audio/categories',
  favorites: '/audio/favoris',
  recent: '/audio/recents',
  history: '/audio/historique',
  transcriptions: '/audio/transcriptions',
  folders: '/audio/dossiers',
  storage: '/audio/stockage',
};

const PATH_TO_LOCAL_PAGE: Record<string, AppPage> = Object.fromEntries(
  Object.entries(LOCAL_PAGE_TO_PATH).map(([k, v]) => [v as string, k as AppPage])
);

export function routeToPath(route: VoxRouteState): string {
  switch (route.page) {
    case 'vox_vitrine':
      return '/vitrine';
    case 'vox_feed':
      return '/accueil';
    case 'vox_discover':
      return '/explorer';
    case 'vox_search':
      return route.searchQuery ? `/recherche?q=${encodeURIComponent(route.searchQuery)}` : '/recherche';
    case 'vox_tag':
      return `/tag/${encodeURIComponent(route.tagName || 'vox')}`;
    case 'vox_post':
      return `/p/${encodeURIComponent(route.postId || '')}`;
    case 'vox_profile':
      return route.profileHandle
        ? `/u/${encodeURIComponent(route.profileHandle)}`
        : route.profileUserId
          ? `/u/id/${encodeURIComponent(route.profileUserId)}`
          : '/profil';
    case 'vox_collections':
      return '/enregistres';
    case 'vox_stats':
      return '/statistiques';
    case 'vox_messages':
      return route.conversationId ? `/messages/${encodeURIComponent(route.conversationId)}` : '/messages';
    case 'vox_notifications':
      return '/notifications';
    case 'vox_admin':
      return '/admin';
    case 'vox_legal':
      return '/legal';
    case 'vox_help':
      return '/aide';
    case 'vox_not_found':
      return '/introuvable';
    case 'vox_friends':
      return '/amis';
    case 'vox_groups':
      return '/groupes';
    case 'vox_pages':
      return '/pages';
    case 'settings':
      return '/reglages';
    case 'radio_home':
      return '/radio';
    case 'radio_explore':
      return '/radio/explorer';
    case 'radio_favorites':
      return '/radio/favoris';
    case 'radio_history':
      return '/radio/historique';
    case 'radio_playlists':
      return '/radio/listes';
    case 'radio_submit':
      return '/radio/proposer';
    case 'radio_premium':
      return '/radio/premium';
    case 'radio_admin':
      return '/radio/admin';
    default:
      return LOCAL_PAGE_TO_PATH[route.page] ?? '/accueil';
  }
}

export function parseRouteFromLocation(loc: Location = window.location): VoxRouteState {
  // Routage par hash (#/...) en priorité (Electron + Web mobile/hébergé pour éviter les 404 au rechargement)
  const hasHashRoute = loc.hash.startsWith('#/') || loc.hash.startsWith('#');
  const hashContent = hasHashRoute ? loc.hash.slice(1) : '';
  const rawSource =
    loc.protocol === 'file:'
      ? hashContent || '/accueil'
      : hashContent.startsWith('/')
        ? hashContent
        : `${loc.pathname}${loc.search}`;

  // Compatibilité avec anciens liens ?post=...
  const url = new URL(rawSource.startsWith('/') ? rawSource : `/${rawSource}`, 'http://vox.local');
  const legacyPost = url.searchParams.get('post');
  if (legacyPost) {
    return { page: 'vox_post', postId: legacyPost };
  }

  const p = url.pathname.replace(/\/+$/, '') || '/';

  if (p === '/') return { page: 'vox_feed' };
  if (p === '/vitrine') return { page: 'vox_vitrine' };
  if (p === '/accueil') return { page: 'vox_feed' };
  if (p === '/explorer') return { page: 'vox_discover' };
  if (p === '/recherche') return { page: 'vox_search', searchQuery: url.searchParams.get('q') ?? '' };
  if (p === '/enregistres') return { page: 'vox_collections' };
  if (p === '/statistiques') return { page: 'vox_stats' };
  if (p === '/notifications') return { page: 'vox_notifications' };
  if (p === '/admin' || p === '/moderation') return { page: 'vox_admin' };
  if (p === '/reglages') return { page: 'settings' };
  if (p === '/radio') return { page: 'radio_home' };
  if (p === '/radio/explorer') return { page: 'radio_explore' };
  if (p === '/radio/favoris') return { page: 'radio_favorites' };
  if (p === '/radio/historique') return { page: 'radio_history' };
  if (p === '/radio/listes') return { page: 'radio_playlists' };
  if (p === '/radio/proposer') return { page: 'radio_submit' };
  if (p === '/radio/premium') return { page: 'radio_premium' };
  if (p === '/radio/admin') return { page: 'radio_admin' };
  if (p === '/legal') return { page: 'vox_legal' };
  if (p === '/aide') return { page: 'vox_help' };
  if (p === '/amis') return { page: 'vox_friends' };
  if (p === '/groupes') return { page: 'vox_groups' };
  if (p === '/pages') return { page: 'vox_pages' };
  if (p === '/profil') return { page: 'vox_profile' };

  if (p.startsWith('/tag/')) {
    return { page: 'vox_tag', tagName: decodeURIComponent(p.slice('/tag/'.length)) };
  }
  if (p.startsWith('/p/')) {
    return { page: 'vox_post', postId: decodeURIComponent(p.slice('/p/'.length)) };
  }
  if (p.startsWith('/u/id/')) {
    return { page: 'vox_profile', profileUserId: decodeURIComponent(p.slice('/u/id/'.length)) };
  }
  if (p.startsWith('/u/')) {
    return { page: 'vox_profile', profileHandle: decodeURIComponent(p.slice('/u/'.length)) };
  }
  if (p === '/messages') {
    return { page: 'vox_messages' };
  }
  if (p.startsWith('/messages/')) {
    return { page: 'vox_messages', conversationId: decodeURIComponent(p.slice('/messages/'.length)) };
  }
  if (PATH_TO_LOCAL_PAGE[p]) {
    return { page: PATH_TO_LOCAL_PAGE[p] };
  }

  return { page: 'vox_not_found' };
}

export function buildVoxShareUrl(webBaseUrl: string | null, route: VoxRouteState): string {
  const origin =
    window.location.protocol === 'file:'
      ? webBaseUrl || 'http://127.0.0.1:4310'
      : window.location.origin;
  return `${origin.replace(/\/+$/, '')}/#${routeToPath(route)}`;
}

export function syncBrowserHistory(route: VoxRouteState, replace = false): void {
  const pathStr = routeToPath(route);
  const nextHash = `#${pathStr}`;
  if (window.location.protocol === 'file:') {
    if (window.location.hash !== nextHash) {
      if (replace) window.history.replaceState(route, '', nextHash);
      else window.history.pushState(route, '', nextHash);
    }
  } else {
    // Toujours garder pathname sur "/" afin que le rechargement mobile ne déclenche jamais un 404 côté proxy
    const targetUrl = `/${nextHash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentUrl !== targetUrl) {
      if (replace) window.history.replaceState(route, '', targetUrl);
      else window.history.pushState(route, '', targetUrl);
    }
  }
}

export function runWithViewTransition(updateDom: () => void): void {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => void };
  if (!reduced && typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(updateDom);
  } else {
    updateDom();
  }
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Compass,
  Disc3,
  Feather,
  Globe2,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Music2,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Sparkles,
  Sun,
  User,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AppPage,
  AppSettings,
  AudioCategory,
  AudioTrack,
  AuthorizedFolder,
  FilterState,
  Playlist,
  ScanProgress,
  SortState,
  TrackViewMode,
  TranscriptSegment,
} from './types/audio';
import type {
  VoxCollection,
  VoxConversation,
  VoxNotification,
  VoxPost,
  VoxPostKind,
  VoxUser,
} from './types/vox';
import { CATEGORY_LABELS, DEFAULT_FILTERS, FLUID_PRESETS } from './types/audio';
import { getStoredLocalProfile, getStoredToken, getVoxClient, setStoredLocalProfile, setStoredToken } from './api/client';
import { useAudioPlayer } from './store/useAudioPlayer';
import { useSocialAudioPlayer } from './store/useSocialAudioPlayer';
import { useRadioPlayer } from './store/useRadioPlayer';
import { radioClient } from './api/radioClient';
import type { RadioStation } from './types/radio';
import { RadioFab } from './components/RadioFab';
import { RadioMiniPlayer } from './components/RadioMiniPlayer';
import { RadioHomePage } from './pages/radio/RadioHomePage';
import { RadioExplorePage } from './pages/radio/RadioExplorePage';
import { RadioFavoritesPage, RadioHistoryPage, RadioPlaylistsPage } from './pages/radio/RadioLibraryPages';
import { RadioSubmitPage } from './pages/radio/RadioSubmitPage';
import { RadioPremiumPage } from './pages/radio/RadioPremiumPage';
import { RadioAdminPage } from './pages/radio/RadioAdminPage';
import { FluidBackground } from './components/FluidBackground';
import { Sidebar } from './components/Sidebar';
import { RightPanel } from './components/RightPanel';
import {
  FloatingMiniPlayer,
  buildActiveMiniMedia,
  type FloatingPlayerMode,
} from './components/FloatingMiniPlayer';
import { ExpandedPlayer } from './components/ExpandedPlayer';
import { LyricsTheaterView } from './components/LyricsTheaterView';
import { OnboardingModal } from './components/OnboardingModal';
import { ScanProgressBanner } from './components/ScanProgressBanner';
import { AuthModal } from './components/AuthModal';
import { VoxComposerModal } from './components/VoxComposerModal';
import { VoxAvatar } from './components/VoxGraphics';
import { VoxFeedPage } from './pages/VoxFeedPage';
import { VoxDiscoverPage } from './pages/VoxDiscoverPage';
import { VoxMessagesPage } from './pages/VoxMessagesPage';
import { VoxNotificationsPage } from './pages/VoxNotificationsPage';
import { VoxProfilePage } from './pages/VoxProfilePage';
import { VoxAdminPage } from './pages/VoxAdminPage';
import { VoxPostDetailPage } from './pages/VoxPostDetailPage';
import { VoxHelpPage, VoxLegalPage, VoxNotFoundPage, VoxStatsPage, VoxTagPage } from './pages/VoxExtraPages';
import { VoxFriendsPage, VoxGroupsPage, VoxPagesDirectoryPage } from './pages/VoxCommunityPages';
import { VoxRightRail } from './components/VoxRightRail';
import { MobileHeader } from './components/MobileHeader';
import { MobileMenuDrawer } from './components/MobileMenuDrawer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileAudioFab } from './components/MobileAudioFab';
import { useIsMobile } from './hooks/useIsMobile';
import { HomePage } from './pages/HomePage';
import { AllAudiosPage } from './pages/AllAudiosPage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { FoldersPage } from './pages/FoldersPage';
import { FavoritesPage, HistoryPage, RecentPage } from './pages/CollectionPages';
import { TranscriptionsPage } from './pages/TranscriptionsPage';
import { SettingsPage, StoragePage } from './pages/StorageAndSettingsPages';
import { getDisplayTitle, isElectronRuntime, registerBrowserBlobUrl } from './utils/format';
import { isAndroidNativeAudioAvailable } from './native/androidAudioBridge';
import {
  parseRouteFromLocation,
  runWithViewTransition,
  syncBrowserHistory,
  type VoxRouteState,
} from './utils/voxRouter';

const QUICK_SEARCH_SUGGESTIONS = [
  'Les conférences de plus d’une heure',
  'Les audios en français',
  'Les enregistrements ajoutés hier',
  'Les fichiers que je n’ai jamais écoutés',
];

const LOCAL_AUDIO_PAGES: AppPage[] = [
  'home',
  'all',
  'playlists',
  'categories',
  'favorites',
  'recent',
  'history',
  'transcriptions',
  'folders',
  'storage',
];

const RADIO_PAGES: AppPage[] = [
  'radio_home',
  'radio_explore',
  'radio_favorites',
  'radio_history',
  'radio_playlists',
  'radio_submit',
  'radio_premium',
  'radio_admin',
];

const MINI_MODE_KEY = 'vox_floating_player_mode';
const THEME_STORAGE_KEY = 'vox_ui_theme';

function loadMiniPlayerMode(): FloatingPlayerMode {
  try {
    const v = localStorage.getItem(MINI_MODE_KEY);
    if (v === 'compact' || v === 'expanded' || v === 'hidden') return v;
  } catch {
    // ignore
  }
  return 'expanded';
}

function loadSavedTheme(): 'dark' | 'light' {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export const App: React.FC = () => {
  const client = getVoxClient();
  const isMobile = useIsMobile();

  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>({
    onboardingCompleted: true,
    autoScanOnStart: true,
    analyzeAcoustics: true,
    whisperModel: 'Xenova/whisper-tiny',
    defaultTranscriptionLanguage: 'auto',
    externalTranscriptionEnabled: false,
    externalApiProvider: 'none',
    externalApiEndpoint: 'https://api.openai.com/v1/audio/transcriptions',
    externalApiKey: '',
    externalApiModel: 'whisper-1',
    playbackVolume: 0.9,
    playbackSpeed: 1,
    shuffle: false,
    repeatMode: 'off',
    subtitleDisplayMode: 'below',
    subtitlesEnabled: true,
    fluidPresetId: 'ocean_waves',
  });

  // Navigation & Routeur VOX réel (avec historique & position de défilement)
  const initialRoute = useRef<VoxRouteState>(parseRouteFromLocation()).current;
  const [activePage, setActivePage] = useState<AppPage>(initialRoute.page);
  const [routeStack, setRouteStack] = useState<(VoxRouteState & { scrollTop?: number })[]>([initialRoute]);
  const [navIndex, setNavIndex] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // État Social VOX (zéro compte par défaut)
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState<VoxUser | null>(null);
  const [usersCount, setUsersCount] = useState(0);
  const [suggestedUsers, setSuggestedUsers] = useState<VoxUser[]>([]);
  const [webUrl, setWebUrl] = useState<string | null>(null);
  const [socialLoading, setSocialLoading] = useState(true);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>(() => loadSavedTheme());
  const [mobileNavHidden, setMobileNavHidden] = useState(false);
  const [mobileNavExpanded, setMobileNavExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [friendsInitialTab, setFriendsInitialTab] = useState<'suggestions' | 'following' | 'followers'>('suggestions');
  const [pagesInitialOnlyFollowed, setPagesInitialOnlyFollowed] = useState(false);
  const lastScrollTopRef = useRef(0);
  const pageScrollRef = useRef<HTMLDivElement | null>(null);

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [composerState, setComposerState] = useState<{
    open: boolean;
    kind: VoxPostKind;
    draft?: VoxPost | null;
  }>({ open: false, kind: 'text', draft: null });

  const [feedTab, setFeedTab] = useState<'for_you' | 'following' | 'trending' | 'world'>('for_you');
  const [showDrafts, setShowDrafts] = useState(false);
  const [posts, setPosts] = useState<VoxPost[]>([]);
  const [drafts, setDrafts] = useState<VoxPost[]>([]);
  const [collections, setCollections] = useState<VoxCollection[]>([]);
  const [conversations, setConversations] = useState<VoxConversation[]>([]);
  const [notifications, setNotifications] = useState<VoxNotification[]>([]);
  const [profileUserId, setProfileUserId] = useState<string | null>(initialRoute.profileUserId ?? null);
  const [profileHandle, setProfileHandle] = useState<string | null>(initialRoute.profileHandle ?? null);
  const [routePostId, setRoutePostId] = useState<string | null>(initialRoute.postId ?? null);
  const [routeTagName, setRouteTagName] = useState<string | null>(initialRoute.tagName ?? null);
  const [initialConvId, setInitialConvId] = useState<string | null>(initialRoute.conversationId ?? null);
  const [voxSearchInput, setVoxSearchInput] = useState(initialRoute.searchQuery ?? '');
  const [voxDiscoverQuery, setVoxDiscoverQuery] = useState(initialRoute.searchQuery ?? '');
  const [voxDiscoverCategory, setVoxDiscoverCategory] = useState('all');

  // Audio local (outil secondaire préservé)
  const [activeCategoryParam, setActiveCategoryParam] = useState<AudioCategory | null>(null);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [lyricsTheaterOpen, setLyricsTheaterOpen] = useState(false);
  const [folders, setFolders] = useState<AuthorizedFolder[]>([]);
  const [allTracks, setAllTracks] = useState<AudioTrack[]>([]);
  const [filteredTracks, setFilteredTracks] = useState<AudioTrack[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<SortState>({ field: 'addedAt', direction: 'desc' });
  const [viewMode, setViewMode] = useState<TrackViewMode>('list');
  const [interpretedSummary, setInterpretedSummary] = useState<string | null>(null);
  const [snippetMatches, setSnippetMatches] = useState<Record<string, { startSec: number; text: string }>>({});
  const [scanProgress, setScanProgress] = useState<ScanProgress>({
    status: 'idle',
    detectedCount: 0,
    analyzedCount: 0,
    classifiedCount: 0,
    newCount: 0,
    updatedCount: 0,
    duplicateCount: 0,
    missingCount: 0,
    errorCount: 0,
    currentFile: null,
    errors: [],
    startedAt: null,
    finishedAt: null,
  });
  const [hasPendingScan, setHasPendingScan] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [inspectedTrack, setInspectedTrack] = useState<AudioTrack | null>(null);
  const [inspectedSegments, setInspectedSegments] = useState<TranscriptSegment[]>([]);
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const [miniPlayerMode, setMiniPlayerMode] = useState<FloatingPlayerMode>(() => loadMiniPlayerMode());

  const [renameTarget, setRenameTarget] = useState<AudioTrack | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [removeTarget, setRemoveTarget] = useState<AudioTrack | null>(null);
  const [createFilterPlaylistModal, setCreateFilterPlaylistModal] = useState(false);
  const [filterPlaylistName, setFilterPlaylistName] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [transcribingTrackId, setTranscribingTrackId] = useState<string | null>(null);
  const [transcriptionMsg, setTranscriptionMsg] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const browserFolderInputRef = useRef<HTMLInputElement | null>(null);
  const browserFilesInputRef = useRef<HTMLInputElement | null>(null);
  const browserTracksRef = useRef<AudioTrack[]>([]);
  const browserFoldersRef = useRef<AuthorizedFolder[]>([]);
  const resumeLocalAfterSocialRef = useRef(false);
  const resumeLocalFnRef = useRef<() => Promise<boolean>>(async () => false);

  const changeMiniPlayerMode = useCallback((mode: FloatingPlayerMode) => {
    setMiniPlayerMode(mode);
    try {
      localStorage.setItem(MINI_MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', uiTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, uiTheme);
    } catch {
      // ignore
    }
  }, [uiTheme]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const applyRouteState = useCallback((route: VoxRouteState, restoreScroll?: number) => {
    setLyricsTheaterOpen(false);
    setActivePage(route.page);
    if (route.page !== 'playlists') setActivePlaylistId(null);
    if (route.postId !== undefined) setRoutePostId(route.postId ?? null);
    if (route.tagName !== undefined) setRouteTagName(route.tagName ?? null);
    if (route.profileHandle !== undefined || route.profileUserId !== undefined) {
      setProfileHandle(route.profileHandle ?? null);
      setProfileUserId(route.profileUserId ?? null);
    }
    if (route.conversationId !== undefined) setInitialConvId(route.conversationId ?? null);
    if (route.searchQuery !== undefined) setVoxDiscoverQuery(route.searchQuery);

    requestAnimationFrame(() => {
      if (pageScrollRef.current) {
        pageScrollRef.current.scrollTop = restoreScroll ?? 0;
      }
    });
  }, []);

  const openRoute = useCallback(
    (route: VoxRouteState, pushToBrowser = true) => {
      const currentScroll = pageScrollRef.current?.scrollTop ?? 0;
      runWithViewTransition(() => {
        applyRouteState(route, 0);
        setRouteStack((prev) => {
          const copy = prev.slice(0, navIndex + 1);
          if (copy[copy.length - 1]) {
            copy[copy.length - 1] = { ...copy[copy.length - 1], scrollTop: currentScroll };
          }
          const next = [...copy, { ...route, scrollTop: 0 }];
          setNavIndex(next.length - 1);
          return next;
        });
        if (pushToBrowser) syncBrowserHistory(route, false);
      });
    },
    [applyRouteState, navIndex]
  );

  const navigateTo = useCallback(
    (page: AppPage) => {
      if (page === 'vox_profile') {
        openRoute({ page: 'vox_profile', profileUserId: currentUser?.id ?? null, profileHandle: currentUser?.handle ?? null });
        return;
      }
      openRoute({ page });
    },
    [currentUser?.handle, currentUser?.id, openRoute]
  );

  const goBack = () => {
    if (lyricsTheaterOpen) {
      setLyricsTheaterOpen(false);
      return;
    }
    if (navIndex > 0) {
      const nextIdx = navIndex - 1;
      const target = routeStack[nextIdx];
      runWithViewTransition(() => {
        setNavIndex(nextIdx);
        applyRouteState(target, target.scrollTop ?? 0);
        syncBrowserHistory(target, true);
      });
    }
  };

  const goForward = () => {
    if (navIndex < routeStack.length - 1) {
      const nextIdx = navIndex + 1;
      const target = routeStack[nextIdx];
      runWithViewTransition(() => {
        setNavIndex(nextIdx);
        applyRouteState(target, target.scrollTop ?? 0);
        syncBrowserHistory(target, true);
      });
    }
  };

  useEffect(() => {
    const onUrlChange = () => {
      const parsed = parseRouteFromLocation();
      runWithViewTransition(() => {
        applyRouteState(parsed, 0);
      });
    };
    window.addEventListener('popstate', onUrlChange);
    window.addEventListener('hashchange', onUrlChange);
    return () => {
      window.removeEventListener('popstate', onUrlChange);
      window.removeEventListener('hashchange', onUrlChange);
    };
  }, [applyRouteState]);

  const refreshLibrary = useCallback(async () => {
    const [f, tr, pls, pending] = await Promise.all([
      client.listFolders(),
      client.getAllTracks(false),
      client.listPlaylists(),
      client.hasPendingScan(),
    ]);
    const mergedFolders = [...browserFoldersRef.current, ...f];
    const mergedTracks = [...browserTracksRef.current, ...tr];
    setFolders(mergedFolders);
    setAllTracks(mergedTracks);
    setPlaylists(pls);
    setHasPendingScan(pending);
    setInspectedTrack((curr) => (curr ? mergedTracks.find((x) => x.id === curr.id) ?? curr : mergedTracks[0] ?? null));
  }, [client]);

  const refreshSocial = useCallback(
    async (overrideToken?: string | null, tabOverride?: 'for_you' | 'following' | 'trending' | 'world') => {
      const activeToken = overrideToken !== undefined ? overrideToken : token;
      const activeTab = tabOverride ?? feedTab;
      setSocialLoading(true);
      try {
        const localProfile = getStoredLocalProfile();
        const [authInfo, feedPosts, usersList, webInfo] = await Promise.all([
          client.voxAuthStatus(activeToken).catch(() => ({ user: null, usersCount: 0 })),
          client.voxListFeed(activeToken, { tab: activeTab, status: 'published' }).catch(() => [] as VoxPost[]),
          client.voxListUsers(activeToken, '').catch(() => [] as VoxUser[]),
          client.voxWebInfo().catch(() => ({ port: null, url: null })),
        ]);
        setUsersCount(authInfo.usersCount);
        setPosts(feedPosts);
        setSuggestedUsers(usersList);
        if (webInfo.url) setWebUrl(webInfo.url);

        if (activeToken && authInfo.user) {
          setStoredLocalProfile(null);
          setCurrentUser(authInfo.user);
          const [draftList, cols, convs, notifs] = await Promise.all([
            client.voxListFeed(activeToken, {
              tab: 'world',
              authorId: authInfo.user.id,
              status: 'draft',
            }).catch(() => [] as VoxPost[]),
            client.voxListCollections(activeToken).catch(() => [] as VoxCollection[]),
            client.voxListConversations(activeToken, false).catch(() => [] as VoxConversation[]),
            client.voxListNotifications(activeToken).catch(() => [] as VoxNotification[]),
          ]);
          setDrafts(draftList);
          setCollections(cols);
          setConversations(convs);
          setNotifications(notifs);
        } else {
          if (activeToken && !authInfo.user) {
            setStoredToken(null);
            setToken(null);
          }
          setCurrentUser(localProfile);
          setDrafts([]);
          setCollections([]);
          setConversations([]);
          setNotifications([]);
        }
      } finally {
        setSocialLoading(false);
      }
    },
    [client, feedTab, token]
  );

  const player = useAudioPlayer({
    initialVolume: settings.playbackVolume,
    initialSpeed: settings.playbackSpeed,
    initialShuffle: settings.shuffle,
    initialRepeat: settings.repeatMode,
    onTrackUpdated: refreshLibrary,
  });

  resumeLocalFnRef.current = player.resumeLocalAudio;

  const socialPlayer = useSocialAudioPlayer({
    onEnded: () => {
      if (resumeLocalAfterSocialRef.current) {
        resumeLocalAfterSocialRef.current = false;
        resumeLocalFnRef.current().catch(() => {});
      }
    },
  });

  // RESONO RADIO — état global persistant
  const [radioTotalStations, setRadioTotalStations] = useState(0);
  const [radioFavoritesCount, setRadioFavoritesCount] = useState(0);
  const [radioRefreshTick, setRadioRefreshTick] = useState(0);
  const [radioExplorePreset, setRadioExplorePreset] = useState<{
    query?: string;
    continent?: string;
    country?: string;
    category?: string;
  }>({});

  const radioPlayer = useRadioPlayer({
    onPlayStarted: () => {
      resumeLocalAfterSocialRef.current = false;
      player.pauseLocalAudio();
      socialPlayer.pauseSocialAudio();
    },
    onToast: showToast,
  });

  const refreshRadioSummary = useCallback(async () => {
    try {
      const [facets, favs] = await Promise.all([
        radioClient.getFacets(),
        radioClient.listFavorites().catch(() => [] as RadioStation[]),
      ]);
      setRadioTotalStations(facets.totalActive);
      setRadioFavoritesCount(favs.length);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshRadioSummary();
    radioPlayer.refreshPlanAndAlarm();
  }, [currentUser?.id, radioRefreshTick, refreshRadioSummary]);

  const handleToggleRadioFavorite = useCallback(
    async (station: RadioStation) => {
      try {
        const res = await radioClient.toggleFavorite(station.id);
        setRadioFavoritesCount(res.count);
        radioPlayer.updateStationFavoriteFlag(station.id, res.favorite);
        setRadioRefreshTick((t) => t + 1);
        showToast(res.favorite ? `« ${station.name} » ajoutée aux favoris.` : `« ${station.name} » retirée des favoris.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Action impossible.');
      }
    },
    [radioPlayer, showToast]
  );

  useEffect(() => {
    let unsubScan: (() => void) | undefined;
    let unsubTrans: (() => void) | undefined;

    (async () => {
      const [s, f, tr, pls, prog, pending] = await Promise.all([
        client.getSettings(),
        client.listFolders(),
        client.getAllTracks(false),
        client.listPlaylists(),
        client.getScanProgress(),
        client.hasPendingScan(),
      ]);
      setSettings(s);
      setFolders(f);
      setAllTracks(tr);
      setFilteredTracks(tr);
      setPlaylists(pls);
      setScanProgress(prog);
      setHasPendingScan(pending);
      if (tr.length > 0) setInspectedTrack(tr[0]);

      if (s.autoScanOnStart && f.length > 0 && typeof window !== 'undefined' && window.aetherAPI) {
        client.startScan({ resume: pending }).then(() => refreshLibrary());
      }

      await refreshSocial(getStoredToken(), 'for_you');

      player.setVolume(s.playbackVolume);
      player.setPlaybackSpeed(s.playbackSpeed);
      setReady(true);
    })();

    unsubScan = client.onScanProgress((p) => {
      setScanProgress(p);
      if (p.status === 'completed' || p.status === 'paused') {
        refreshLibrary();
      }
    });

    unsubTrans = client.onTranscriptionProgress((ev) => {
      setTranscriptionMsg(ev.message);
      if (ev.stage === 'done' || ev.stage === 'no_speech' || ev.stage === 'error') {
        setTranscribingTrackId(null);
        refreshLibrary();
      }
    });

    return () => {
      unsubScan?.();
      unsubTrans?.();
    };
  }, [client, refreshLibrary]);

  useEffect(() => {
    if (!ready) return;
    client.voxListFeed(token, { tab: feedTab, status: 'published' }).then(setPosts).catch(() => {});
  }, [ready, feedTab, token, client]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    client.queryLibrary(filters, sort).then((res) => {
      if (cancelled) return;
      const q = filters.searchQuery.trim().toLowerCase();
      const matchingBrowser = browserTracksRef.current.filter((t) => {
        if (filters.categories.length > 0 && !filters.categories.includes(t.category)) return false;
        if (filters.onlyFavorites && !t.isFavorite) return false;
        if (filters.folderPaths.length > 0 && !filters.folderPaths.includes(t.folderPath)) return false;
        if (q) {
          const hay = `${t.tagTitle ?? ''} ${t.tagArtist ?? ''} ${t.fileName} ${t.folderPath}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      setFilteredTracks([...matchingBrowser, ...res.tracks]);
      setSnippetMatches(res.matchedTranscriptSnippets);
      setInterpretedSummary(res.interpretedFiltersSummary);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, allTracks, filters, sort, client]);

  useEffect(() => {
    const targetId = inspectedTrack?.id ?? player.currentTrack?.id;
    if (!targetId) {
      setInspectedSegments([]);
      return;
    }
    if (targetId === player.currentTrack?.id) {
      setInspectedSegments(player.transcriptSegments);
      return;
    }
    client.getTranscriptSegments(targetId).then(setInspectedSegments);
  }, [inspectedTrack?.id, player.currentTrack?.id, player.transcriptSegments, allTracks, client]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setShowSearchSuggestions(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        navigateTo('all');
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        if (socialPlayer.isPlaying && socialPlayer.activePost) {
          e.preventDefault();
          socialPlayer.pauseSocialAudio();
        } else if (player.currentTrack) {
          e.preventDefault();
          player.togglePlayPause();
        }
      } else if (e.key === 'ArrowRight') {
        if (player.currentTrack && !socialPlayer.isPlaying) {
          e.preventDefault();
          player.skipBy(10);
        }
      } else if (e.key === 'ArrowLeft') {
        if (player.currentTrack && !socialPlayer.isPlaying) {
          e.preventDefault();
          player.skipBy(-10);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player, socialPlayer, navigateTo]);

  const handleAddFolders = async (paths: string[]) => {
    const res = await client.addFolders(paths);
    if (res.errors.length > 0) showToast(res.errors.join(' | '));
    await refreshLibrary();
  };

  const handleImportBrowserFiles = useCallback(
    (files: FileList) => {
      const now = Date.now();
      const added: AudioTrack[] = [];
      const seenFolders = new Map<string, AuthorizedFolder>(
        browserFoldersRef.current.map((f) => [f.path, { ...f }])
      );

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isAudio =
          file.type.startsWith('audio/') ||
          /\.(mp3|m4a|wav|ogg|flac|aac|opus|webm|wma)$/i.test(file.name);
        if (!isAudio) continue;

        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        const relParts = relPath.split('/').filter(Boolean);
        const folderPath = relParts.length > 1 ? relParts.slice(0, -1).join('/') : 'Téléphone';
        const folderName = relParts.length > 1 ? relParts[relParts.length - 2] : 'Téléphone';

        const id = `browser-${now}-${i}-${Math.random().toString(36).slice(2, 7)}`;
        const blobUrl = URL.createObjectURL(file);
        registerBrowserBlobUrl(id, blobUrl);

        const dotIdx = file.name.lastIndexOf('.');
        const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '.mp3';
        const baseName = dotIdx > 0 ? file.name.slice(0, dotIdx) : file.name;

        const existingFolder = seenFolders.get(folderPath);
        if (existingFolder) {
          existingFolder.trackCount = (existingFolder.trackCount ?? 0) + 1;
          existingFolder.lastScanAt = now;
        } else {
          seenFolders.set(folderPath, {
            id: folderPath,
            path: folderPath,
            name: folderName,
            addedAt: now,
            lastScanAt: now,
            enabled: true,
            existsOnDisk: true,
            trackCount: 1,
          });
        }

        added.push({
          id,
          path: relPath || file.name,
          fileName: file.name,
          folderPath,
          authorizedRootId: folderPath,
          extension: ext,
          format: ext.replace('.', '').toUpperCase() || 'AUDIO',
          sizeBytes: file.size,
          durationSec: null,
          bitrate: null,
          sampleRate: null,
          channels: null,
          codec: file.type || null,
          contentHash: null,
          createdAtFs: file.lastModified || now,
          modifiedAtFs: file.lastModified || now,
          addedAt: now,
          lastPlayedAt: null,
          playCount: 0,
          resumePositionSec: 0,
          playState: 'unplayed',
          isFavorite: false,
          listenLater: false,
          isMissing: false,
          tagTitle: baseName,
          tagArtist: folderName,
          tagAlbum: null,
          tagGenre: null,
          tagYear: null,
          tagComment: null,
          artworkPath: null,
          hasMetadata: false,
          detectedLanguage: null,
          category: 'music',
          subcategory: 'other_music',
          classificationConfidence: 1,
          classificationSource: 'manual',
          classificationReason: 'Importé depuis un dossier local',
          acousticProfile: null,
          transcriptStatus: 'none',
          transcriptLanguage: null,
          transcriptError: null,
          transcriptPreview: null,
        });
      }

      if (added.length === 0) {
        showToast('Aucun fichier audio trouvé dans la sélection.');
        return;
      }

      const nextFolders = Array.from(seenFolders.values()).sort((a, b) => a.name.localeCompare(b.name));
      browserFoldersRef.current = nextFolders;
      browserTracksRef.current = [...added, ...browserTracksRef.current];

      setFolders((prev) => {
        const nonBrowser = prev.filter((f) => !seenFolders.has(f.path));
        return [...nextFolders, ...nonBrowser];
      });
      setAllTracks((prev) => [...added, ...prev]);
      setFilteredTracks((prev) => [...added, ...prev]);
      setInspectedTrack(added[0]);

      const folderCount = new Set(added.map((t) => t.folderPath)).size;
      showToast(
        `${added.length} audio${added.length > 1 ? 's' : ''} importé${added.length > 1 ? 's' : ''} (${folderCount} dossier${folderCount > 1 ? 's' : ''}).`
      );
      navigateTo('folders');
    },
    [navigateTo, showToast]
  );

  const handlePickAndAddFolders = async () => {
    if (!isElectronRuntime() && !isAndroidNativeAudioAvailable()) {
      browserFolderInputRef.current?.click();
      return;
    }
    const picked = await client.pickFolders();
    if (picked.length > 0) {
      await handleAddFolders(picked);
      await client.updateSettings({ onboardingCompleted: true });
      await client.startScan();
      await refreshLibrary();
    }
  };

  const handleStartFirstScan = async () => {
    const next = await client.updateSettings({ onboardingCompleted: true });
    setSettings(next);
    setShowOnboarding(false);
    await client.startScan();
    await refreshLibrary();
  };

  const handleTranscribe = async (trackId: string, language = 'auto', force = false) => {
    setTranscribingTrackId(trackId);
    setTranscriptionMsg('Préparation de la reconnaissance vocale locale...');
    const res = await client.transcribeTrack(trackId, {
      language,
      force,
      useExternal: settings.externalTranscriptionEnabled,
    });
    setTranscribingTrackId(null);
    setTranscriptionMsg(null);
    if (res.status === 'done') {
      showToast('Transcription générée avec succès.');
      if (player.currentTrack?.id === trackId) {
        player.setTranscriptSegments(res.segments);
      }
    } else {
      showToast(res.message);
    }
    await refreshLibrary();
  };

  const handleExportTranscript = async (trackId: string, format: 'txt' | 'srt' | 'vtt') => {
    const res = await client.exportTranscript(trackId, format);
    if (res.ok && res.savedPath) {
      showToast(`Exporté vers ${res.savedPath}`);
    } else if (res.error) {
      showToast(res.error);
    }
  };

  const currentFluidPreset =
    FLUID_PRESETS.find((p) => p.id === settings.fluidPresetId) ?? FLUID_PRESETS[0];

  const handleCycleFluid = useCallback(async () => {
    const idx = FLUID_PRESETS.findIndex((p) => p.id === settings.fluidPresetId);
    const nextPreset = FLUID_PRESETS[(idx + 1) % FLUID_PRESETS.length];
    const next = await client.updateSettings({ fluidPresetId: nextPreset.id });
    setSettings(next);
  }, [client, settings.fluidPresetId]);

  const handlePlayFromList = (track: AudioTrack, startAtSec?: number, customQueue?: AudioTrack[]) => {
    resumeLocalAfterSocialRef.current = false;
    socialPlayer.pauseSocialAudio();
    radioPlayer.pauseRadio();
    setInspectedTrack(track);
    player.playTrack(track, customQueue ?? filteredTracks, startAtSec);
    if (miniPlayerMode === 'hidden') changeMiniPlayerMode('compact');
  };

  const handleToggleSocialAudio = (post: VoxPost) => {
    const isSwitchingToPlay =
      socialPlayer.activePost?.id !== post.id || !socialPlayer.isPlaying;
    socialPlayer.togglePostAudio(post, () => {
      radioPlayer.pauseRadio();
      if (isSwitchingToPlay && player.isPlaying) {
        resumeLocalAfterSocialRef.current = true;
      }
      player.pauseLocalAudio();
    });
    if (miniPlayerMode === 'hidden') changeMiniPlayerMode('compact');
  };

  const handleOpenComposer = (kind: VoxPostKind = 'text', draft?: VoxPost | null) => {
    if (!currentUser || !token) {
      showToast('Connectez-vous ou créez votre compte VOX pour publier.');
      setAuthModalMode(usersCount === 0 ? 'register' : 'login');
      return;
    }
    setComposerState({ open: true, kind, draft: draft ?? null });
  };

  const handleOpenAuthor = useCallback(
    (userId: string) => {
      openRoute({ page: 'vox_profile', profileUserId: userId, profileHandle: null });
    },
    [openRoute]
  );

  const handleOpenHandle = useCallback(
    (handle: string) => {
      openRoute({ page: 'vox_profile', profileHandle: handle.replace(/^@/, ''), profileUserId: null });
    },
    [openRoute]
  );

  const handleOpenTag = useCallback(
    (tag: string) => {
      openRoute({ page: 'vox_tag', tagName: tag.replace(/^#/, '').toLowerCase() });
    },
    [openRoute]
  );

  const handleOpenPost = useCallback(
    (postId: string) => {
      openRoute({ page: 'vox_post', postId });
    },
    [openRoute]
  );

  const handleStartDmWith = async (userId: string) => {
    if (!currentUser || !token) {
      setAuthModalMode('login');
      return;
    }
    const conv = await client.voxGetOrCreateDirectConversation(token, userId);
    await refreshSocial();
    openRoute({ page: 'vox_messages', conversationId: conv.id });
  };

  const handleLogout = async () => {
    if (token) {
      await client.voxLogout(token).catch(() => {});
    }
    setStoredToken(null);
    setStoredLocalProfile(null);
    setToken(null);
    setCurrentUser(null);
    await refreshSocial(null);
    showToast('Session fermée.');
  };

  const isLocalSection = LOCAL_AUDIO_PAGES.includes(activePage);
  const isRadioSection = RADIO_PAGES.includes(activePage);
  const favoritesCount = allTracks.filter((t) => t.isFavorite).length;
  const unclassifiedCount = allTracks.filter((t) => t.category === 'unclassified').length;
  const transcriptionsCount = allTracks.filter((t) => t.transcriptStatus === 'done').length;
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const unreadMessages = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);

  const quickSuggestions = filters.searchQuery.trim()
    ? allTracks
        .filter((t) => {
          const q = filters.searchQuery.toLowerCase();
          return (
            getDisplayTitle(t).toLowerCase().includes(q) ||
            (t.tagArtist ?? '').toLowerCase().includes(q) ||
            CATEGORY_LABELS[t.category].toLowerCase().includes(q)
          );
        })
        .slice(0, 5)
    : [];

  const activeTrackFresh = player.currentTrack
    ? allTracks.find((t) => t.id === player.currentTrack?.id) ?? player.currentTrack
    : null;

  const activeMiniMedia = buildActiveMiniMedia({
    localTrack: activeTrackFresh,
    localPlaying: player.isPlaying,
    localTime: player.currentTime,
    localDuration: player.duration,
    localVolume: player.volume,
    socialPost: socialPlayer.activePost,
    socialPlaying: socialPlayer.isPlaying,
    socialTime: socialPlayer.currentTime,
    socialDuration: socialPlayer.duration,
    socialVolume: socialPlayer.volume,
  });

  const anyAudioPlaying = player.isPlaying || socialPlayer.isPlaying || radioPlayer.isPlaying;

  return (
    <>
      <FluidBackground
        isPlaying={anyAudioPlaying}
        intense={Boolean(player.expanded || lyricsTheaterOpen)}
        presetId={settings.fluidPresetId}
      />
      <div className="vox-ambient-veil" aria-hidden="true" />

      {!player.expanded && (
        <div className={`app-shell ${isMobile ? 'vox-mobile-shell' : ''}`}>
          <div className="app-workspace">
            {/* ZONE 1 : BARRE LATÉRALE GAUCHE (VOX d'abord, Mon Audio Local en secondaire) */}
            <Sidebar
              activePage={activePage}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
              onNavigate={(p) => {
                if (p === 'vox_profile') setProfileUserId(currentUser?.id ?? null);
                navigateTo(p);
              }}
              onOpenPlaylist={(plId) => {
                setLyricsTheaterOpen(false);
                setActivePlaylistId(plId);
                setActivePage('playlists');
              }}
              onOpenComposer={() => handleOpenComposer('text')}
              onOpenAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
              currentUser={currentUser}
              suggestedUsers={suggestedUsers}
              webUrl={webUrl}
              unreadNotifications={unreadNotifications}
              unreadMessages={unreadMessages}
              playlists={playlists}
              totalTracks={allTracks.length}
              favoritesCount={favoritesCount}
              unclassifiedCount={unclassifiedCount}
              transcriptionsCount={transcriptionsCount}
              scanProgress={scanProgress}
              hasPendingScan={hasPendingScan}
              onTriggerScan={() => client.startScan().then(refreshLibrary)}
              onResumeScan={() => client.startScan({ resume: true }).then(refreshLibrary)}
            />

            {/* ZONE 2 : CONTENU CENTRAL VOX & AUDIO */}
            <main className="main-content">
              {isMobile ? (
                <MobileHeader
                  activePage={activePage}
                  isLocalSection={isLocalSection}
                  canGoBack={navIndex > 0 || lyricsTheaterOpen}
                  currentUser={currentUser}
                  uiTheme={uiTheme}
                  unreadNotifications={unreadNotifications}
                  unreadMessages={unreadMessages}
                  searchValue={isLocalSection ? filters.searchQuery : voxSearchInput}
                  onSearchChange={(val) => {
                    if (isLocalSection) {
                      setFilters((prev) => ({ ...prev, searchQuery: val }));
                    } else {
                      setVoxSearchInput(val);
                    }
                  }}
                  onSearchSubmit={(val) => {
                    if (!isLocalSection) {
                      openRoute({ page: 'vox_search', searchQuery: val });
                    }
                  }}
                  onBack={goBack}
                  onNavigate={navigateTo}
                  onToggleTheme={() => setUiTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                  onOpenAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                  onOpenMenu={() => setMobileMenuOpen(true)}
                />
              ) : (
              <header className="global-topbar">
                <div className="topbar-left">
                  <button
                    className="topbar-circle-btn"
                    onClick={goBack}
                    disabled={navIndex === 0 && !lyricsTheaterOpen}
                    title="Précédent"
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    className="topbar-circle-btn"
                    onClick={goForward}
                    disabled={navIndex >= routeStack.length - 1}
                    title="Suivant"
                  >
                    <ChevronRight size={17} />
                  </button>
                  <button
                    className="topbar-circle-btn"
                    onClick={() => navigateTo('vox_feed')}
                    title="Accueil VOX"
                  >
                    <Home size={16} />
                  </button>
                </div>

                {/* Recherche intelligente contextuelle */}
                <form
                  className="search-pill-wrap"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!isLocalSection) {
                      openRoute({ page: 'vox_search', searchQuery: voxSearchInput.trim() });
                    }
                  }}
                >
                  <Search size={15} color="#a4b0cc" style={{ position: 'absolute', left: 14, pointerEvents: 'none' }} />
                  {isLocalSection ? (
                    <>
                      <input
                        ref={searchInputRef}
                        className="search-pill"
                        placeholder="Rechercher dans Mon Audio Local..."
                        value={filters.searchQuery}
                        onFocus={() => setShowSearchSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowSearchSuggestions(false), 180)}
                        onChange={(e) => {
                          setFilters((prev) => ({ ...prev, searchQuery: e.target.value }));
                          if ((activePage !== 'all' || lyricsTheaterOpen) && e.target.value.trim().length > 0) {
                            navigateTo('all');
                          }
                        }}
                      />
                      {filters.searchQuery && (
                        <button
                          type="button"
                          className="btn btn-icon btn-ghost"
                          style={{ position: 'absolute', right: 6, padding: 4 }}
                          onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                        >
                          <X size={14} />
                        </button>
                      )}
                      {showSearchSuggestions && (
                        <div
                          style={{
                            position: 'absolute',
                            top: 44,
                            left: 0,
                            right: 0,
                            zIndex: 55,
                            background: 'rgba(18, 18, 29, 0.94)',
                            backdropFilter: 'blur(26px)',
                            border: '1px solid rgba(255,255,255,0.14)',
                            borderRadius: 16,
                            boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
                            padding: 10,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 5,
                          }}
                        >
                          {!filters.searchQuery.trim() ? (
                            <>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '2px 6px' }}>
                                Recherches intelligentes locales
                              </div>
                              {QUICK_SEARCH_SUGGESTIONS.map((s) => (
                                <button
                                  type="button"
                                  key={s}
                                  className="nav-item"
                                  style={{ padding: '7px 10px', fontSize: 12.5 }}
                                  onMouseDown={() => {
                                    setFilters((prev) => ({ ...prev, searchQuery: s }));
                                    navigateTo('all');
                                    setShowSearchSuggestions(false);
                                  }}
                                >
                                  <Sparkles size={13} color="#20D9FF" /> {s}
                                </button>
                              ))}
                            </>
                          ) : quickSuggestions.length > 0 ? (
                            quickSuggestions.map((t) => (
                              <button
                                type="button"
                                key={t.id}
                                className="nav-item"
                                style={{ padding: '7px 10px', fontSize: 12.5 }}
                                onMouseDown={() => {
                                  handlePlayFromList(t);
                                  setShowSearchSuggestions(false);
                                }}
                              >
                                <span>{getDisplayTitle(t)}</span>
                                <span className="nav-badge">{CATEGORY_LABELS[t.category]}</span>
                              </button>
                            ))
                          ) : (
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: 6 }}>
                              Filtrer dans Tous les audios...
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <input
                        ref={searchInputRef}
                        className="search-pill"
                        placeholder="Rechercher créateurs, publications, #sujets, posters, audios VOX..."
                        value={voxSearchInput}
                        onChange={(e) => setVoxSearchInput(e.target.value)}
                      />
                      {voxSearchInput && (
                        <button
                          type="button"
                          className="btn btn-icon btn-ghost"
                          style={{ position: 'absolute', right: 6, padding: 4 }}
                          onClick={() => {
                            setVoxSearchInput('');
                            setVoxDiscoverQuery('');
                          }}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </>
                  )}
                </form>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {activeMiniMedia && miniPlayerMode === 'hidden' && (
                    <button
                      type="button"
                      className="btn"
                      data-testid="restore-mini-player"
                      style={{ padding: '6px 12px', fontSize: 12, borderColor: 'rgba(32,217,255,0.4)' }}
                      onClick={() => changeMiniPlayerMode('expanded')}
                      title="Réafficher le mini-lecteur"
                    >
                      <Disc3 size={14} color={anyAudioPlaying ? '#34d399' : '#20D9FF'} />
                      Lecteur
                    </button>
                  )}

                  <button
                    type="button"
                    className="topbar-circle-btn"
                    onClick={() => setUiTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                    title={uiTheme === 'light' ? 'Passer en mode sombre VOX' : 'Passer en mode clair Studio'}
                  >
                    {uiTheme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
                  </button>

                  <button
                    type="button"
                    className="btn"
                    data-fluid-cycle="true"
                    style={{ padding: '6px 12px', fontSize: 12 }}
                    onClick={handleCycleFluid}
                    title="Appuyer pour changer directement de design fluide"
                  >
                    <Sparkles size={14} color="#20D9FF" />
                    <span className="hide-on-narrow">{currentFluidPreset.name}</span>
                  </button>

                  {isLocalSection && (
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => setRightPanelOpen((v) => !v)}
                      title={rightPanelOpen ? 'Masquer le panneau droit' : 'Afficher le panneau droit'}
                    >
                      {rightPanelOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
                      Détails
                    </button>
                  )}

                  <button
                    type="button"
                    className="topbar-circle-btn"
                    onClick={() => navigateTo('vox_notifications')}
                    title="Notifications"
                    style={{ position: 'relative' }}
                  >
                    <Bell size={15} color={unreadNotifications > 0 ? '#20D9FF' : undefined} />
                    {unreadNotifications > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: '#20D9FF',
                        }}
                      />
                    )}
                  </button>

                  {currentUser ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn"
                        data-testid="topbar-profile-btn"
                        style={{ padding: '4px 10px 4px 5px', fontSize: 12 }}
                        onClick={() => navigateTo('vox_profile')}
                      >
                        <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={24} />
                        <span className="hide-on-narrow">@{currentUser.handle}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-ghost"
                        data-testid="topbar-logout-btn"
                        onClick={handleLogout}
                        title="Déconnexion"
                      >
                        <LogOut size={15} />
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn"
                        data-testid="topbar-login-btn"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={() => setAuthModalMode('login')}
                      >
                        <LogIn size={14} /> Connexion
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        data-testid="topbar-register-btn"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={() => setAuthModalMode('register')}
                      >
                        <UserPlus size={14} /> Créer un compte
                      </button>
                    </div>
                  )}
                </div>
              </header>
              )}

              <ScanProgressBanner
                progress={scanProgress}
                onPause={() => client.pauseScan()}
                onResume={() => client.startScan({ resume: true }).then(refreshLibrary)}
                onCancel={() => client.cancelScan()}
              />

              {lyricsTheaterOpen && activeTrackFresh ? (
                <LyricsTheaterView
                  track={activeTrackFresh}
                  currentTime={player.currentTime}
                  segments={player.transcriptSegments}
                  transcribing={transcribingTrackId === activeTrackFresh.id}
                  progressMsg={transcriptionMsg}
                  onClose={() => setLyricsTheaterOpen(false)}
                  onSeek={player.seek}
                  onTranscribe={handleTranscribe}
                  onUpdateSegmentText={async (segId, newText) => {
                    await client.updateTranscriptSegment(segId, newText);
                    await player.refreshTranscript(activeTrackFresh.id);
                  }}
                  onExport={handleExportTranscript}
                />
              ) : (
                <div
                  ref={pageScrollRef}
                  className="page-scroll"
                  onScroll={(e) => {
                    const top = e.currentTarget.scrollTop;
                    const delta = top - lastScrollTopRef.current;
                    if (delta < -8) {
                      // Quand on monte, replier / masquer la barre du bas
                      setMobileNavExpanded(false);
                      setMobileNavHidden(true);
                    } else if (delta > 8 || top > 40) {
                      // Quand on descend, rendre la petite poignée dépliable disponible
                      setMobileNavHidden(false);
                    } else if (top <= 16) {
                      setMobileNavHidden(false);
                    }
                    lastScrollTopRef.current = top;
                  }}
                >
                  {!isOnline && (
                    <div
                      className="glass-card"
                      style={{
                        padding: '10px 14px',
                        marginBottom: 14,
                        borderColor: 'rgba(245, 158, 11, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        fontSize: 13,
                      }}
                    >
                      <WifiOff size={16} color="#fbbf24" />
                      <span>Vous êtes hors ligne. Vos fichiers audio locaux restent accessibles.</span>
                    </div>
                  )}

                  {/* PAGES SOCIALES VOX */}
                  {(activePage === 'vox_feed' || activePage === 'vox_vitrine') && (
                    <VoxFeedPage
                      posts={posts}
                      drafts={drafts}
                      knownUsers={suggestedUsers}
                      loading={socialLoading}
                      activeTab={feedTab}
                      showDrafts={showDrafts}
                      currentUser={currentUser}
                      token={token}
                      webUrl={webUrl}
                      socialAudioActiveId={socialPlayer.activePost?.id ?? null}
                      socialAudioPlaying={socialPlayer.isPlaying}
                      socialAudioTime={socialPlayer.currentTime}
                      socialAudioDuration={socialPlayer.duration}
                      collections={collections}
                      conversations={conversations}
                      onChangeTab={(t) => {
                        setShowDrafts(false);
                        setFeedTab(t);
                      }}
                      onToggleDrafts={() => setShowDrafts((v) => !v)}
                      onOpenComposer={handleOpenComposer}
                      onOpenAuth={(m) => setAuthModalMode(m)}
                      onToggleSocialAudio={handleToggleSocialAudio}
                      onOpenAuthor={handleOpenAuthor}
                      onOpenHandle={handleOpenHandle}
                      onOpenTag={handleOpenTag}
                      onOpenPost={handleOpenPost}
                      onOpenDiscover={() => navigateTo('vox_discover')}
                      onPostMutated={() => refreshSocial()}
                      onToast={showToast}
                    />
                  )}

                  {(activePage === 'vox_discover' || activePage === 'vox_search') && (
                    <VoxDiscoverPage
                      initialQuery={voxDiscoverQuery}
                      initialCategory={voxDiscoverCategory}
                      mode={activePage === 'vox_search' ? 'search' : 'discover'}
                      currentUser={currentUser}
                      token={token}
                      webUrl={webUrl}
                      socialAudioActiveId={socialPlayer.activePost?.id ?? null}
                      socialAudioPlaying={socialPlayer.isPlaying}
                      socialAudioTime={socialPlayer.currentTime}
                      socialAudioDuration={socialPlayer.duration}
                      collections={collections}
                      conversations={conversations}
                      onToggleSocialAudio={handleToggleSocialAudio}
                      onOpenAuthor={handleOpenAuthor}
                      onOpenHandle={handleOpenHandle}
                      onOpenTag={handleOpenTag}
                      onOpenPost={handleOpenPost}
                      onEditPost={(p) => handleOpenComposer(p.kind, p)}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onPostMutated={() => refreshSocial()}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_tag' && routeTagName && (
                    <VoxTagPage
                      tag={routeTagName}
                      currentUser={currentUser}
                      token={token}
                      webUrl={webUrl}
                      socialAudioActiveId={socialPlayer.activePost?.id ?? null}
                      socialAudioPlaying={socialPlayer.isPlaying}
                      socialAudioTime={socialPlayer.currentTime}
                      socialAudioDuration={socialPlayer.duration}
                      collections={collections}
                      conversations={conversations}
                      onToggleSocialAudio={handleToggleSocialAudio}
                      onOpenAuthor={handleOpenAuthor}
                      onOpenHandle={handleOpenHandle}
                      onOpenTag={handleOpenTag}
                      onOpenPost={handleOpenPost}
                      onEditPost={(p) => handleOpenComposer(p.kind, p)}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onPostMutated={() => refreshSocial()}
                      onToast={showToast}
                      onBack={goBack}
                    />
                  )}

                  {activePage === 'vox_post' && routePostId && (
                    <VoxPostDetailPage
                      postId={routePostId}
                      currentUser={currentUser}
                      token={token}
                      webUrl={webUrl}
                      socialAudioActiveId={socialPlayer.activePost?.id ?? null}
                      socialAudioPlaying={socialPlayer.isPlaying}
                      socialAudioTime={socialPlayer.currentTime}
                      socialAudioDuration={socialPlayer.duration}
                      collections={collections}
                      conversations={conversations}
                      onToggleSocialAudio={handleToggleSocialAudio}
                      onOpenAuthor={handleOpenAuthor}
                      onOpenHandle={handleOpenHandle}
                      onOpenTag={handleOpenTag}
                      onOpenPost={handleOpenPost}
                      onEditPost={(p) => handleOpenComposer(p.kind, p)}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onBack={() => (navIndex > 0 ? goBack() : navigateTo('vox_feed'))}
                      onPostMutated={() => refreshSocial()}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_messages' && (
                    <VoxMessagesPage
                      currentUser={currentUser}
                      token={token}
                      initialConversationId={initialConvId}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_notifications' && (
                    <VoxNotificationsPage
                      currentUser={currentUser}
                      notifications={notifications}
                      onMarkAllRead={async () => {
                        if (!token) return;
                        await client.voxMarkNotificationRead(token);
                        await refreshSocial();
                      }}
                      onMarkOneRead={async (nid) => {
                        if (!token) return;
                        await client.voxMarkNotificationRead(token, nid);
                        await refreshSocial();
                      }}
                      onOpenActor={handleOpenAuthor}
                      onOpenPost={handleOpenPost}
                      onOpenMessages={(convId) => {
                        openRoute({ page: 'vox_messages', conversationId: convId ?? null });
                      }}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                    />
                  )}

                  {(activePage === 'vox_profile' || activePage === 'vox_collections') && (
                    <VoxProfilePage
                      profileUserId={activePage === 'vox_collections' ? currentUser?.id ?? null : profileUserId}
                      profileHandle={activePage === 'vox_collections' ? null : profileHandle}
                      initialTab={activePage === 'vox_collections' ? 'favorites' : 'posts'}
                      currentUser={currentUser}
                      token={token}
                      webUrl={webUrl}
                      playlists={playlists}
                      collections={collections}
                      conversations={conversations}
                      socialAudioActiveId={socialPlayer.activePost?.id ?? null}
                      socialAudioPlaying={socialPlayer.isPlaying}
                      socialAudioTime={socialPlayer.currentTime}
                      socialAudioDuration={socialPlayer.duration}
                      onToggleSocialAudio={handleToggleSocialAudio}
                      onOpenAuthor={handleOpenAuthor}
                      onOpenHandle={handleOpenHandle}
                      onOpenTag={handleOpenTag}
                      onOpenPost={handleOpenPost}
                      onEditPost={(p) => handleOpenComposer(p.kind, p)}
                      onOpenStats={() => navigateTo('vox_stats')}
                      onOpenAuth={(m) => setAuthModalMode(m)}
                      onStartDmWith={handleStartDmWith}
                      onOpenPlaylist={(plId) => {
                        setActivePlaylistId(plId);
                        navigateTo('playlists');
                      }}
                      onProfileUpdated={(updated) => setCurrentUser(updated)}
                      onPostMutated={() => refreshSocial()}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_stats' && (
                    <VoxStatsPage
                      currentUser={currentUser}
                      token={token}
                      onOpenPost={handleOpenPost}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                    />
                  )}

                  {activePage === 'vox_admin' && (
                    <VoxAdminPage
                      currentUser={currentUser}
                      onRefreshFeed={() => refreshSocial()}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_legal' && (
                    <VoxLegalPage onBack={() => (navIndex > 0 ? goBack() : navigateTo('vox_feed'))} />
                  )}

                  {activePage === 'vox_help' && (
                    <VoxHelpPage onBack={() => (navIndex > 0 ? goBack() : navigateTo('vox_feed'))} />
                  )}

                  {activePage === 'vox_friends' && (
                    <VoxFriendsPage
                      currentUser={currentUser}
                      token={token}
                      initialTab={friendsInitialTab}
                      onOpenAuthor={handleOpenAuthor}
                      onStartDmWith={handleStartDmWith}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onRefreshSocial={() => refreshSocial()}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_groups' && (
                    <VoxGroupsPage
                      currentUser={currentUser}
                      onOpenAuthor={handleOpenAuthor}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_pages' && (
                    <VoxPagesDirectoryPage
                      currentUser={currentUser}
                      initialOnlyFollowed={pagesInitialOnlyFollowed}
                      onOpenAuthor={handleOpenAuthor}
                      onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'vox_not_found' && (
                    <VoxNotFoundPage onGoHome={() => navigateTo('vox_feed')} />
                  )}

                  {/* PAGES SECONDAIRES : AUDIO PERSONNEL DE L'APPAREIL */}
                  {activePage === 'home' && (
                    <HomePage
                      tracks={allTracks}
                      playlists={playlists}
                      hasFolders={folders.length > 0}
                      onNavigate={navigateTo}
                      onOpenCategory={(cat) => {
                        setActiveCategoryParam(cat);
                        navigateTo('categories');
                      }}
                      onOpenPlaylist={(plId) => {
                        setActivePlaylistId(plId);
                        navigateTo('playlists');
                      }}
                      onPlayTrack={(t, q) => handlePlayFromList(t, undefined, q)}
                      onFocusSearch={() => searchInputRef.current?.focus()}
                      onAddFolderFlow={() => setShowOnboarding(true)}
                    />
                  )}

                  {activePage === 'all' && (
                    <AllAudiosPage
                      allTracks={allTracks}
                      filteredTracks={filteredTracks}
                      filters={filters}
                      sort={sort}
                      viewMode={viewMode}
                      interpretedSummary={interpretedSummary}
                      snippetMatches={snippetMatches}
                      currentTrackId={player.currentTrack?.id ?? null}
                      isPlaying={player.isPlaying}
                      playlists={playlists}
                      onFiltersChange={setFilters}
                      onSortChange={setSort}
                      onViewModeChange={setViewMode}
                      onCreateFilteredPlaylist={() => {
                        setFilterPlaylistName('');
                        setCreateFilterPlaylistModal(true);
                      }}
                      onSelectTrack={(t) => {
                        setInspectedTrack(t);
                        setRightPanelOpen(true);
                      }}
                      onPlayTrack={(t, startSec) => handlePlayFromList(t, startSec)}
                      onTogglePlayPause={() => {
                        socialPlayer.pauseSocialAudio();
                        player.togglePlayPause();
                      }}
                      onToggleFavorite={async (id) => {
                        await client.toggleFavorite(id);
                        await refreshLibrary();
                      }}
                      onToggleListenLater={async (id) => {
                        await client.toggleListenLater(id);
                        await refreshLibrary();
                      }}
                      onAddToQueue={player.addToQueue}
                      onAddToPlaylist={async (pid, ids) => {
                        await client.addTracksToPlaylist(pid, ids);
                        await refreshLibrary();
                        showToast(`${ids.length} fichier(s) ajouté(s) à la playlist.`);
                      }}
                      onRevealInFolder={async (id) => {
                        const res = await client.revealInFolder(id);
                        if (!res.ok && res.error) showToast(res.error);
                      }}
                      onRequestRename={(t) => {
                        setRenameTarget(t);
                        setRenameInput(t.fileName.replace(/\.[^.]+$/, ''));
                      }}
                      onRequestRemove={(t) => setRemoveTarget(t)}
                    />
                  )}

                  {activePage === 'playlists' && (
                    <PlaylistsPage
                      playlists={playlists}
                      activePlaylistId={activePlaylistId}
                      onSelectPlaylist={setActivePlaylistId}
                      onPlayTracks={(trList, idx = 0) => {
                        if (trList[idx]) handlePlayFromList(trList[idx], undefined, trList);
                      }}
                      onCreatePlaylist={async (name, desc) => {
                        await client.createPlaylist(name, desc || null, 'custom');
                        await refreshLibrary();
                        showToast(`Playlist « ${name} » créée.`);
                      }}
                      onDeletePlaylist={async (pid) => {
                        await client.deletePlaylist(pid);
                        await refreshLibrary();
                        showToast('Playlist supprimée.');
                      }}
                      onToggleFavorite={async (pid) => {
                        await client.togglePlaylistFavorite(pid);
                        await refreshLibrary();
                      }}
                      onRemoveTrackFromPlaylist={async (pid, tid) => {
                        await client.removeTrackFromPlaylist(pid, tid);
                        await refreshLibrary();
                      }}
                      onReorderPlaylist={async (pid, orderedIds) => {
                        await client.reorderPlaylistTracks(pid, orderedIds);
                        await refreshLibrary();
                      }}
                    />
                  )}

                  {activePage === 'categories' && (
                    <CategoriesPage
                      tracks={allTracks}
                      initialCategory={activeCategoryParam}
                      onPlayTrack={(t, q) => handlePlayFromList(t, undefined, q)}
                      onReclassify={async (id, cat, sub) => {
                        await client.updateClassification(id, cat, sub);
                        await refreshLibrary();
                      }}
                      onSelectTrack={setInspectedTrack}
                    />
                  )}

                  {activePage === 'folders' && (
                    <FoldersPage
                      folders={folders}
                      tracks={allTracks}
                      onPickAndAddFolders={handlePickAndAddFolders}
                      onToggleFolderEnabled={async (id, en) => {
                        await client.setFolderEnabled(id, en);
                        await refreshLibrary();
                      }}
                      onRemoveFolder={async (id) => {
                        await client.removeFolder(id);
                        await refreshLibrary();
                      }}
                      onScanNow={() => client.startScan().then(refreshLibrary)}
                      onPlayTrack={(t, q) => handlePlayFromList(t, undefined, q)}
                      onSelectTrack={setInspectedTrack}
                    />
                  )}

                  {activePage === 'favorites' && (
                    <FavoritesPage
                      tracks={allTracks}
                      currentTrackId={player.currentTrack?.id ?? null}
                      isPlaying={player.isPlaying}
                      playlists={playlists}
                      onPlayTrack={(t, q) => handlePlayFromList(t, undefined, q)}
                      onTogglePlayPause={player.togglePlayPause}
                      onSelectTrack={setInspectedTrack}
                      onToggleFavorite={async (id) => {
                        await client.toggleFavorite(id);
                        await refreshLibrary();
                      }}
                      onToggleListenLater={async (id) => {
                        await client.toggleListenLater(id);
                        await refreshLibrary();
                      }}
                      onAddToQueue={player.addToQueue}
                      onAddToPlaylist={async (pid, ids) => {
                        await client.addTracksToPlaylist(pid, ids);
                        await refreshLibrary();
                      }}
                      onRevealInFolder={(id) => client.revealInFolder(id)}
                      onRequestRename={(t) => {
                        setRenameTarget(t);
                        setRenameInput(t.fileName.replace(/\.[^.]+$/, ''));
                      }}
                      onRequestRemove={setRemoveTarget}
                    />
                  )}

                  {activePage === 'recent' && (
                    <RecentPage
                      tracks={allTracks}
                      onPlayTrack={(t, q) => handlePlayFromList(t, undefined, q)}
                      onSelectTrack={setInspectedTrack}
                    />
                  )}

                  {activePage === 'history' && <HistoryPage onPlayTrack={(t) => handlePlayFromList(t)} />}

                  {activePage === 'transcriptions' && (
                    <TranscriptionsPage
                      tracks={allTracks}
                      transcribingTrackId={transcribingTrackId}
                      progressMsg={transcriptionMsg}
                      onPlayTrackAt={(t, sec) => handlePlayFromList(t, sec, [t])}
                      onTranscribe={handleTranscribe}
                      onExport={handleExportTranscript}
                    />
                  )}

                  {activePage === 'storage' && (
                    <StoragePage
                      onRevealInFolder={(id) => client.revealInFolder(id)}
                      onRemoveTrack={async (id) => {
                        await client.removeTrackFromLibrary(id);
                        await refreshLibrary();
                      }}
                    />
                  )}

                  {activePage === 'settings' && (
                    <SettingsPage
                      settings={settings}
                      theme={uiTheme}
                      onChangeTheme={setUiTheme}
                      onUpdateSettings={async (partial) => {
                        const next = await client.updateSettings(partial);
                        setSettings(next);
                      }}
                    />
                  )}

                  {/* PAGES RESONO RADIO (CATALOGUE MONDIAL SANS API) */}
                  {activePage === 'radio_home' && (
                    <RadioHomePage
                      currentUser={currentUser}
                      activeStationId={radioPlayer.activeStation?.id ?? null}
                      isRadioPlaying={radioPlayer.isPlaying}
                      isBuffering={radioPlayer.isBuffering}
                      refreshTick={radioRefreshTick}
                      onPlayStation={(st) => radioPlayer.playStation(st)}
                      onToggleFavorite={handleToggleRadioFavorite}
                      onNavigate={navigateTo}
                      onOpenExplore={(preset) => {
                        setRadioExplorePreset(preset);
                        navigateTo('radio_explore');
                      }}
                    />
                  )}

                  {activePage === 'radio_explore' && (
                    <RadioExplorePage
                      initialFilters={radioExplorePreset}
                      activeStationId={radioPlayer.activeStation?.id ?? null}
                      isRadioPlaying={radioPlayer.isPlaying}
                      isBuffering={radioPlayer.isBuffering}
                      refreshTick={radioRefreshTick}
                      isSignedIn={Boolean(currentUser)}
                      onPlayStation={(st) => radioPlayer.playStation(st)}
                      onToggleFavorite={handleToggleRadioFavorite}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'radio_favorites' && (
                    <RadioFavoritesPage
                      activeStationId={radioPlayer.activeStation?.id ?? null}
                      isRadioPlaying={radioPlayer.isPlaying}
                      isBuffering={radioPlayer.isBuffering}
                      refreshTick={radioRefreshTick}
                      onPlayStation={(st) => radioPlayer.playStation(st)}
                      onToggleFavorite={handleToggleRadioFavorite}
                      onNavigate={navigateTo}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'radio_history' && (
                    <RadioHistoryPage
                      activeStationId={radioPlayer.activeStation?.id ?? null}
                      isRadioPlaying={radioPlayer.isPlaying}
                      isBuffering={radioPlayer.isBuffering}
                      refreshTick={radioRefreshTick}
                      onPlayStation={(st) => radioPlayer.playStation(st)}
                      onToggleFavorite={handleToggleRadioFavorite}
                      onNavigate={navigateTo}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'radio_playlists' && (
                    <RadioPlaylistsPage
                      activeStationId={radioPlayer.activeStation?.id ?? null}
                      isRadioPlaying={radioPlayer.isPlaying}
                      isBuffering={radioPlayer.isBuffering}
                      refreshTick={radioRefreshTick}
                      isSignedIn={Boolean(currentUser)}
                      onOpenAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onPlayStation={(st) => radioPlayer.playStation(st)}
                      onToggleFavorite={handleToggleRadioFavorite}
                      onNavigate={navigateTo}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'radio_submit' && (
                    <RadioSubmitPage
                      currentUser={currentUser}
                      onOpenAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'radio_premium' && (
                    <RadioPremiumPage
                      currentUser={currentUser}
                      sleepRemainingSec={radioPlayer.sleepRemainingSec}
                      onStartSleepTimer={radioPlayer.startSleepTimer}
                      onRefreshPlan={() => radioPlayer.refreshPlanAndAlarm()}
                      onOpenAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                      onOpenAdmin={() => navigateTo('radio_admin')}
                      onToast={showToast}
                    />
                  )}

                  {activePage === 'radio_admin' && (
                    <RadioAdminPage
                      currentUser={currentUser}
                      onCatalogChanged={() => {
                        setRadioRefreshTick((t) => t + 1);
                        refreshRadioSummary();
                      }}
                      onToast={showToast}
                    />
                  )}
                </div>
              )}
            </main>

            {/* ZONE 3 : PANNEAU DROIT AGORA (Tendances, Suggestions, Liens VOX & Légal) ou DÉTAILS AUDIO LOCAL */}
            {!isLocalSection && !isRadioSection && activePage !== 'vox_messages' && activePage !== 'vox_admin' ? (
              <VoxRightRail
                posts={posts}
                suggestedUsers={suggestedUsers}
                currentUser={currentUser}
                token={token}
                webUrl={webUrl}
                onOpenTag={handleOpenTag}
                onOpenHandle={handleOpenHandle}
                onOpenPost={handleOpenPost}
                onOpenCategoryDiscover={(cat) => {
                  setVoxDiscoverCategory(cat);
                  setVoxDiscoverQuery('');
                  navigateTo('vox_discover');
                }}
                onNavigate={navigateTo}
                onRequireAuth={() => setAuthModalMode(usersCount === 0 ? 'register' : 'login')}
                onRefreshSocial={() => refreshSocial()}
                onToast={showToast}
              />
            ) : (
              rightPanelOpen &&
              isLocalSection && (
                <RightPanel
                  selectedTrack={inspectedTrack ?? activeTrackFresh}
                  queue={player.queue}
                  currentTrackId={player.currentTrack?.id ?? null}
                  transcriptSegments={inspectedSegments}
                  onClose={() => setRightPanelOpen(false)}
                  onPlayTrack={(t, sec) => handlePlayFromList(t, sec)}
                  onRemoveFromQueue={player.removeFromQueue}
                  onClearQueue={player.clearQueue}
                  onReclassify={async (id, cat, sub) => {
                    await client.updateClassification(id, cat, sub);
                    await refreshLibrary();
                  }}
                  onTranscribe={(id) => handleTranscribe(id, settings.defaultTranscriptionLanguage, false)}
                  onRevealInFolder={(id) => client.revealInFolder(id)}
                  onToggleListenLater={async (id) => {
                    await client.toggleListenLater(id);
                    await refreshLibrary();
                  }}
                  onToggleFavorite={async (id) => {
                    await client.toggleFavorite(id);
                    await refreshLibrary();
                  }}
                />
              )
            )}
          </div>

          {/* ICÔNES FLOTTANTES DÉPLAÇABLES MUSIQUE & RADIO (MOBILE, TABLETTE & PC) */}
          <RadioFab
            activePage={activePage}
            isRadioSection={isRadioSection}
            totalStations={radioTotalStations}
            favoritesCount={radioFavoritesCount}
            currentUser={currentUser}
            hasActiveStation={Boolean(radioPlayer.activeStation)}
            isRadioPlaying={radioPlayer.isPlaying}
            activeStationName={radioPlayer.activeStation?.name}
            onToggleRadioPlay={() => radioPlayer.togglePlayPause()}
            onNavigate={navigateTo}
          />
          <MobileAudioFab
            activePage={activePage}
            isLocalSection={isLocalSection}
            totalTracks={allTracks.length}
            favoritesCount={favoritesCount}
            unclassifiedCount={unclassifiedCount}
            transcriptionsCount={transcriptionsCount}
            scanProgress={scanProgress}
            hasPendingScan={hasPendingScan}
            hasActiveMedia={Boolean(activeMiniMedia)}
            isMediaPlaying={Boolean(activeMiniMedia?.isPlaying)}
            onToggleMediaPlay={() => {
              radioPlayer.pauseRadio();
              if (activeMiniMedia?.source === 'social' && socialPlayer.activePost) {
                socialPlayer.togglePostAudio(socialPlayer.activePost, () => player.pauseLocalAudio());
              } else {
                socialPlayer.pauseSocialAudio();
                player.togglePlayPause();
              }
            }}
            onNavigate={navigateTo}
            onTriggerScan={() => client.startScan().then(refreshLibrary)}
            onResumeScan={() => client.startScan({ resume: true }).then(refreshLibrary)}
            onPickFolder={() => browserFolderInputRef.current?.click()}
            onPickFiles={() => browserFilesInputRef.current?.click()}
          />

          {/* LECTEUR RADIO LIVE PERSISTANT */}
          {radioPlayer.activeStation && (
            <RadioMiniPlayer
              station={radioPlayer.activeStation}
              isPlaying={radioPlayer.isPlaying}
              isBuffering={radioPlayer.isBuffering}
              error={radioPlayer.error}
              volume={radioPlayer.volume}
              muted={radioPlayer.muted}
              sleepRemainingSec={radioPlayer.sleepRemainingSec}
              isMobile={isMobile}
              onTogglePlay={() => radioPlayer.togglePlayPause()}
              onRetry={() => radioPlayer.retry()}
              onStop={() => radioPlayer.stopRadio()}
              onVolume={radioPlayer.setVolume}
              onToggleMute={radioPlayer.toggleMute}
              onToggleFavorite={handleToggleRadioFavorite}
              onOpenRadioHome={() => navigateTo('radio_home')}
            />
          )}

          {/* MENU DÉROULANT MOBILE (3 traits) */}
          {isMobile && (
            <MobileMenuDrawer
              open={mobileMenuOpen}
              activePage={activePage}
              currentUser={currentUser}
              uiTheme={uiTheme}
              unreadNotifications={unreadNotifications}
              unreadMessages={unreadMessages}
              onClose={() => setMobileMenuOpen(false)}
              onNavigate={(p) => {
                setMobileNavExpanded(false);
                setMobileNavHidden(false);
                navigateTo(p);
              }}
              onOpenFriendsTab={(t) => {
                setFriendsInitialTab(t);
                setMobileNavExpanded(false);
                setMobileNavHidden(false);
                navigateTo('vox_friends');
              }}
              onOpenPagesTab={(onlyFollowed) => {
                setPagesInitialOnlyFollowed(onlyFollowed);
                setMobileNavExpanded(false);
                setMobileNavHidden(false);
                navigateTo('vox_pages');
              }}
              onSearchSubmit={(val) => openRoute({ page: 'vox_search', searchQuery: val })}
              onToggleTheme={() => setUiTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              onOpenAuth={(mode) => setAuthModalMode(mode)}
              onLogout={handleLogout}
            />
          )}

          {/* BARRE NAVIGATION MOBILE DÉPLIABLE (repliée en petite icône en bas par défaut) */}
          {isMobile && (
            <MobileBottomNav
              activePage={activePage}
              hidden={mobileNavHidden}
              expanded={mobileNavExpanded}
              unreadMessages={unreadMessages}
              onToggleExpand={() => setMobileNavExpanded((v) => !v)}
              onNavigate={(p) => {
                setMobileNavExpanded(false);
                navigateTo(p);
              }}
              onOpenComposer={() => {
                setMobileNavExpanded(false);
                handleOpenComposer('text');
              }}
            />
          )}

          {/* MINI-LECTEUR FLOTTANT : masqué sur le fil social mobile ou quand la radio live est affichée */}
          {(!isMobile || isLocalSection) && !radioPlayer.activeStation && (
            <FloatingMiniPlayer
              media={activeMiniMedia}
              mode={miniPlayerMode}
              onChangeMode={changeMiniPlayerMode}
              onTogglePlay={() => {
                if (activeMiniMedia?.source === 'social' && socialPlayer.activePost) {
                  socialPlayer.togglePostAudio(socialPlayer.activePost, () => player.pauseLocalAudio());
                } else {
                  socialPlayer.pauseSocialAudio();
                  player.togglePlayPause();
                }
              }}
              onPrev={player.playPrev}
              onNext={() => player.playNext(false)}
              onSeek={(sec) => {
                if (activeMiniMedia?.source === 'social') socialPlayer.seekSocialAudio(sec);
                else player.seek(sec);
              }}
              onVolume={(v) => {
                if (activeMiniMedia?.source === 'social') socialPlayer.setSocialVolume(v);
                else player.setVolume(v);
              }}
              onOpenFullPlayer={() => player.setExpanded(true)}
            />
          )}
        </div>
      )}

      {/* LECTEUR DÉVELOPPÉ LOCAL */}
      {activeTrackFresh && player.expanded && (
        <ExpandedPlayer
          track={activeTrackFresh}
          isPlaying={player.isPlaying}
          currentTime={player.currentTime}
          duration={player.duration}
          volume={player.volume}
          muted={player.muted}
          playbackSpeed={player.playbackSpeed}
          shuffle={player.shuffle}
          repeatMode={player.repeatMode}
          sleepTimer={player.sleepTimer}
          playbackError={player.playbackError}
          segments={player.transcriptSegments}
          subtitleMode={settings.subtitleDisplayMode}
          subtitlesEnabled={settings.subtitlesEnabled}
          transcribing={transcribingTrackId === activeTrackFresh.id}
          transcriptionProgressMsg={transcriptionMsg}
          onClose={() => player.setExpanded(false)}
          onTogglePlay={() => {
            socialPlayer.pauseSocialAudio();
            player.togglePlayPause();
          }}
          onPrev={player.playPrev}
          onNext={() => player.playNext(false)}
          onSeek={player.seek}
          onSkipBy={player.skipBy}
          onVolumeChange={player.setVolume}
          onToggleMute={player.toggleMute}
          onSpeedChange={player.setPlaybackSpeed}
          onToggleShuffle={player.toggleShuffle}
          onCycleRepeat={player.cycleRepeat}
          onSleepTimerChange={player.startSleepMinutes}
          onToggleFavorite={async (id) => {
            await client.toggleFavorite(id);
            await refreshLibrary();
          }}
          onToggleListenLater={async (id) => {
            await client.toggleListenLater(id);
            await refreshLibrary();
          }}
          onChangeSubtitleMode={async (mode) => {
            const next = await client.updateSettings({ subtitleDisplayMode: mode });
            setSettings(next);
          }}
          onToggleSubtitles={async () => {
            const next = await client.updateSettings({
              subtitlesEnabled: !settings.subtitlesEnabled,
            });
            setSettings(next);
          }}
          onTranscribe={handleTranscribe}
          onUpdateSegmentText={async (segId, newText) => {
            await client.updateTranscriptSegment(segId, newText);
            await player.refreshTranscript(activeTrackFresh.id);
          }}
          onExportTranscript={handleExportTranscript}
          fluidPresetName={currentFluidPreset.name}
          onCycleFluid={handleCycleFluid}
        />
      )}

      {/* AUTHENTIFICATION VOX (AUCUN COMPTE PAR DÉFAUT) */}
      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          usersCount={usersCount}
          onAuthenticated={async (user, newToken) => {
            if (newToken) {
              setStoredLocalProfile(null);
              setStoredToken(newToken);
              setToken(newToken);
              setCurrentUser(user);
              setAuthModalMode(null);
              await refreshSocial(newToken);
            } else {
              setStoredToken(null);
              setStoredLocalProfile(user);
              setToken(null);
              setCurrentUser(user);
              setAuthModalMode(null);
            }
            showToast(`Bienvenue sur RESONO, ${user.displayName} !`);
          }}
          onClose={() => setAuthModalMode(null)}
        />
      )}

      {/* COMPOSER MULTIMÉDIA VOX */}
      {composerState.open && currentUser && token && (
        <VoxComposerModal
          initialKind={composerState.kind}
          draftPost={composerState.draft}
          currentUser={currentUser}
          token={token}
          onPublished={async () => {
            setComposerState({ open: false, kind: 'text', draft: null });
            await refreshSocial();
            showToast('Contenu VOX enregistré !');
          }}
          onClose={() => setComposerState({ open: false, kind: 'text', draft: null })}
        />
      )}

      {/* ASSISTANT DOSSIERS LOCAUX (À LA DEMANDE UNIQUEMENT) */}
      {showOnboarding && (
        <OnboardingModal
          folders={folders}
          onAddFolders={handleAddFolders}
          onRemoveFolder={async (id) => {
            await client.removeFolder(id);
            await refreshLibrary();
          }}
          onStartFirstScan={handleStartFirstScan}
          onSkipForNow={async () => {
            const next = await client.updateSettings({ onboardingCompleted: true });
            setSettings(next);
            setShowOnboarding(false);
          }}
        />
      )}

      {renameTarget && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 460 }}>
            <h3 style={{ marginTop: 0 }}>Renommer le fichier audio</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Fichier actuel : <strong>{renameTarget.fileName}</strong>
            </p>
            <input
              className="select-input"
              style={{ width: '100%' }}
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="btn" onClick={() => setRenameTarget(null)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                disabled={!renameInput.trim()}
                onClick={async () => {
                  const res = await client.renameTrack(renameTarget.id, renameInput);
                  if (!res.ok) showToast(res.error ?? 'Échec du renommage');
                  else showToast('Fichier renommé.');
                  setRenameTarget(null);
                  await refreshLibrary();
                }}
              >
                Confirmer le renommage
              </button>
            </div>
          </div>
        </div>
      )}

      {removeTarget && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 450 }}>
            <h3 style={{ marginTop: 0 }}>Retirer de la bibliothèque ?</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              « {getDisplayTitle(removeTarget)} » sera retiré de votre liste locale, mais le fichier
              original restera intact sur votre ordinateur.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="btn" onClick={() => setRemoveTarget(null)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                style={{ background: '#dc2626' }}
                onClick={async () => {
                  await client.removeTrackFromLibrary(removeTarget.id);
                  setRemoveTarget(null);
                  await refreshLibrary();
                }}
              >
                Retirer de la bibliothèque
              </button>
            </div>
          </div>
        </div>
      )}

      {createFilterPlaylistModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 450 }}>
            <h3 style={{ marginTop: 0 }}>Créer une playlist dynamique à partir des filtres</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Cette playlist se mettra automatiquement à jour lorsque de nouveaux fichiers
              correspondants seront détectés.
            </p>
            <input
              className="select-input"
              style={{ width: '100%' }}
              placeholder="Nom de la playlist..."
              value={filterPlaylistName}
              onChange={(e) => setFilterPlaylistName(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="btn" onClick={() => setCreateFilterPlaylistModal(false)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                disabled={!filterPlaylistName.trim()}
                onClick={async () => {
                  await client.createPlaylist(
                    filterPlaylistName.trim(),
                    'Playlist créée depuis les filtres avancés',
                    'filtered',
                    filters
                  );
                  setCreateFilterPlaylistModal(false);
                  await refreshLibrary();
                  showToast(`Playlist dynamique « ${filterPlaylistName.trim()} » créée.`);
                }}
              >
                Créer la playlist
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: isMobile
              ? activeMiniMedia && miniPlayerMode !== 'hidden'
                ? 168
                : 94
              : activeMiniMedia && miniPlayerMode !== 'hidden'
                ? 110
                : 24,
            left: isMobile ? 16 : 24,
            right: isMobile ? 16 : undefined,
            zIndex: 95,
            background: 'rgba(18, 18, 29, 0.96)',
            border: '1px solid rgba(32, 217, 255, 0.45)',
            borderRadius: 12,
            padding: '10px 16px',
            fontSize: 13,
            color: '#FFFFFF',
            textAlign: isMobile ? 'center' : 'left',
            boxShadow: '0 12px 32px rgba(0,0,0,0.6)',
          }}
        >
          {toast}
        </div>
      )}
      {/* Sélecteurs cachés pour importer des dossiers / audios sur navigateur mobile & web */}
      <input
        ref={(el) => {
          browserFolderInputRef.current = el;
          if (el) {
            el.setAttribute('webkitdirectory', '');
            el.setAttribute('directory', '');
          }
        }}
        type="file"
        multiple
        accept="audio/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportBrowserFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={browserFilesInputRef}
        type="file"
        multiple
        accept="audio/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportBrowserFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
    </>
  );
};

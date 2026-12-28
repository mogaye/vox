import { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import type { RadioAlarmConfig, RadioStation } from '../types/radio';
import { radioClient } from '../api/radioClient';

interface UseRadioPlayerOptions {
  onPlayStarted?: () => void;
  onToast?: (msg: string) => void;
}

const VOLUME_KEY = 'resono_radio_volume';

function loadSavedVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
    }
  } catch {
    // ignore
  }
  return 0.85;
}

function isHlsStream(url: string): boolean {
  return /\.m3u8(\?|$|#)/i.test(url) || url.toLowerCase().includes('mpegurl');
}

export function useRadioPlayer({ onPlayStarted, onToast }: UseRadioPlayerOptions = {}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastAlarmTriggerRef = useRef<string>('');
  const onPlayStartedRef = useRef(onPlayStarted);
  const onToastRef = useRef(onToast);
  onPlayStartedRef.current = onPlayStarted;
  onToastRef.current = onToast;

  const [activeStation, setActiveStation] = useState<RadioStation | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolumeState] = useState<number>(() => loadSavedVolume());
  const [muted, setMuted] = useState(false);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const [alarm, setAlarm] = useState<RadioAlarmConfig | null>(null);
  const [isPremium, setIsPremium] = useState(false);

  const destroyHls = useCallback(() => {
    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch {
        // ignore
      }
      hlsRef.current = null;
    }
  }, []);

  const ensureAudioElement = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'none';
      el.crossOrigin = 'anonymous';
      el.volume = volume;
      el.muted = muted;

      el.addEventListener('playing', () => {
        setIsPlaying(true);
        setIsBuffering(false);
        setError(null);
      });
      el.addEventListener('pause', () => {
        setIsPlaying(false);
        setIsBuffering(false);
      });
      el.addEventListener('waiting', () => {
        setIsBuffering(true);
      });
      el.addEventListener('canplay', () => {
        setIsBuffering(false);
      });
      el.addEventListener('error', () => {
        setIsPlaying(false);
        setIsBuffering(false);
        setError('Impossible de lire ce flux audio direct. Vérifiez la connexion ou réessayez.');
      });
      audioRef.current = el;
    }
    return audioRef.current;
  }, [muted, volume]);

  const pauseRadio = useCallback(() => {
    const el = audioRef.current;
    if (el) {
      el.pause();
    }
    setIsPlaying(false);
    setIsBuffering(false);
  }, []);

  const stopRadio = useCallback(() => {
    destroyHls();
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    setIsPlaying(false);
    setIsBuffering(false);
    setError(null);
    setActiveStation(null);
    setSleepEndsAt(null);
    setSleepRemainingSec(0);
  }, [destroyHls]);

  const playStation = useCallback(
    async (station: RadioStation) => {
      onPlayStartedRef.current?.();
      destroyHls();
      setActiveStation(station);
      setError(null);
      setIsBuffering(true);

      const el = ensureAudioElement();
      el.volume = volume;
      el.muted = muted;

      const streamUrl = station.streamUrl.trim();
      const lowerOk = streamUrl.startsWith('http://') || streamUrl.startsWith('https://');
      if (!lowerOk) {
        setIsBuffering(false);
        setError('URL de flux audio invalide.');
        return;
      }

      try {
        // Certains flux Shoutcast/Icecast n'exposent pas d'en-tête CORS : ne pas bloquer la lecture directe.
        if (isHlsStream(streamUrl)) {
          el.removeAttribute('crossorigin');
          if (el.canPlayType('application/vnd.apple.mpegurl')) {
            el.src = streamUrl;
          } else if (Hls.isSupported()) {
            const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
            hlsRef.current = hls;
            hls.loadSource(streamUrl);
            hls.attachMedia(el);
            hls.on(Hls.Events.ERROR, (_ev, data) => {
              if (data.fatal) {
                setIsPlaying(false);
                setIsBuffering(false);
                setError('Flux HLS indisponible ou bloqué par la station.');
              }
            });
          } else {
            el.src = streamUrl;
          }
        } else {
          el.removeAttribute('crossorigin');
          el.src = streamUrl;
        }

        await el.play();
        setIsPlaying(true);
        setIsBuffering(false);
        radioClient.recordPlay(station.id, 0).catch(() => {});
      } catch (err) {
        setIsPlaying(false);
        setIsBuffering(false);
        setError(
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Lecture bloquée par le navigateur. Appuyez sur Lecture.'
            : 'Flux inaccessible ou format non supporté par ce navigateur.'
        );
      }
    },
    [destroyHls, ensureAudioElement, muted, volume]
  );

  const togglePlayPause = useCallback(async () => {
    if (!activeStation) return;
    if (isPlaying) {
      pauseRadio();
    } else {
      await playStation(activeStation);
    }
  }, [activeStation, isPlaying, pauseRadio, playStation]);

  const retry = useCallback(async () => {
    if (!activeStation) return;
    await playStation(activeStation);
  }, [activeStation, playStation]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      if (clamped > 0) audioRef.current.muted = false;
    }
    try {
      localStorage.setItem(VOLUME_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const startSleepTimer = useCallback((minutes: number | null) => {
    if (!minutes || minutes <= 0) {
      setSleepEndsAt(null);
      setSleepRemainingSec(0);
      return;
    }
    const end = Date.now() + minutes * 60 * 1000;
    setSleepEndsAt(end);
    setSleepRemainingSec(minutes * 60);
    onToastRef.current?.(`Minuteur de sommeil activé : arrêt dans ${minutes} min.`);
  }, []);

  const updateStationFavoriteFlag = useCallback((stationId: string, favorite: boolean) => {
    setActiveStation((prev) =>
      prev && prev.id === stationId ? { ...prev, isFavorite: favorite } : prev
    );
  }, []);

  const refreshPlanAndAlarm = useCallback(async () => {
    try {
      const info = await radioClient.getPlan();
      setIsPremium(info.plan === 'premium');
      setAlarm(info.alarm);
    } catch {
      // ignore
    }
  }, []);

  // Minuteur de sommeil
  useEffect(() => {
    if (!sleepEndsAt) return;
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((sleepEndsAt - Date.now()) / 1000));
      setSleepRemainingSec(rem);
      if (rem <= 0) {
        setSleepEndsAt(null);
        pauseRadio();
        onToastRef.current?.('Minuteur de sommeil terminé : radio mise en pause.');
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [pauseRadio, sleepEndsAt]);

  // Réveil radio Premium
  useEffect(() => {
    if (!isPremium || !alarm?.enabled || !alarm.stationId || !alarm.timeHHMM) return;
    const targetStationId = alarm.stationId;
    const targetTime = alarm.timeHHMM;
    const id = window.setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()} ${currentHHMM}`;
      if (currentHHMM === targetTime && lastAlarmTriggerRef.current !== dayKey) {
        lastAlarmTriggerRef.current = dayKey;
        radioClient
          .getStation(targetStationId)
          .then((st) => {
            if (st && st.status === 'active') {
              onToastRef.current?.(`Réveil radio : lecture de ${st.name}`);
              playStation(st).catch(() => {});
            }
          })
          .catch(() => {});
      }
    }, 15000);
    return () => window.clearInterval(id);
  }, [alarm, isPremium, playStation]);

  // Nettoyage à la destruction
  useEffect(() => {
    return () => {
      destroyHls();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [destroyHls]);

  return {
    activeStation,
    isPlaying,
    isBuffering,
    error,
    volume,
    muted,
    sleepEndsAt,
    sleepRemainingSec,
    alarm,
    isPremium,
    playStation,
    togglePlayPause,
    pauseRadio,
    stopRadio,
    retry,
    setVolume,
    toggleMute,
    startSleepTimer,
    updateStationFavoriteFlag,
    refreshPlanAndAlarm,
  };
}

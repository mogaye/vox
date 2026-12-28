import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioTrack, TranscriptSegment } from '../types/audio';
import { getTrackStreamUrl } from '../utils/format';
import { getVoxClient } from '../api/client';

export type RepeatMode = 'off' | 'one' | 'all';
export type SleepTimerMode = null | { type: 'minutes'; remainingSec: number } | { type: 'end_of_track' };

export function useAudioPlayer(options: {
  initialVolume: number;
  initialSpeed: number;
  initialShuffle: boolean;
  initialRepeat: RepeatMode;
  onTrackUpdated?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [queue, setQueue] = useState<AudioTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(options.initialVolume);
  const [muted, setMuted] = useState(false);
  const [playbackSpeed, setSpeedState] = useState(options.initialSpeed);
  const [shuffle, setShuffleState] = useState(options.initialShuffle);
  const [repeatMode, setRepeatState] = useState<RepeatMode>(options.initialRepeat);
  const [sleepTimer, setSleepTimer] = useState<SleepTimerMode>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([]);

  const lastSavedPosRef = useRef<number>(0);
  const currentTrackRef = useRef<AudioTrack | null>(null);
  const queueRef = useRef<AudioTrack[]>([]);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeatMode);
  const sleepRef = useRef(sleepTimer);

  currentTrackRef.current = currentTrack;
  queueRef.current = queue;
  shuffleRef.current = shuffle;
  repeatRef.current = repeatMode;
  sleepRef.current = sleepTimer;

  const ensureAudioElement = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'metadata';
      audioRef.current = el;
    }
    return audioRef.current;
  }, []);

  const loadTranscriptForTrack = useCallback(async (trackId: string) => {
    try {
      const segs = await getVoxClient().getTranscriptSegments(trackId);
      setTranscriptSegments(segs);
    } catch {
      setTranscriptSegments([]);
    }
  }, []);

  const playTrack = useCallback(
    async (track: AudioTrack, newQueue?: AudioTrack[], startAtSec?: number) => {
      const el = ensureAudioElement();
      setPlaybackError(null);

      // Sauvegarder la progression de la piste précédente si elle jouait
      if (currentTrackRef.current && currentTrackRef.current.id !== track.id && !currentTrackRef.current.id.startsWith('browser-')) {
        await getVoxClient()
          .updatePlaybackProgress(
            currentTrackRef.current.id,
            el.currentTime || 0,
            Number.isFinite(el.duration) ? el.duration : currentTrackRef.current.durationSec,
            false
          )
          .catch(() => {});
      }

      if (newQueue && newQueue.length > 0) {
        setQueue(newQueue);
      } else if (!queueRef.current.some((t) => t.id === track.id)) {
        setQueue((prev) => [track, ...prev]);
      }

      setCurrentTrack(track);
      setDuration(track.durationSec ?? 0);
      loadTranscriptForTrack(track.id);

      el.src = getTrackStreamUrl(track.id);
      el.volume = muted ? 0 : volume;
      el.playbackRate = playbackSpeed;

      const resumeTarget =
        typeof startAtSec === 'number'
          ? startAtSec
          : track.playState === 'in_progress' &&
              track.resumePositionSec > 3 &&
              (!track.durationSec || track.resumePositionSec < track.durationSec - 4)
            ? track.resumePositionSec
            : 0;

      const applySeekOnMeta = () => {
        if (resumeTarget > 0 && Number.isFinite(el.duration) && resumeTarget < el.duration) {
          el.currentTime = resumeTarget;
          setCurrentTime(resumeTarget);
        } else {
          setCurrentTime(0);
        }
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setDuration(el.duration);
        }
        el.removeEventListener('loadedmetadata', applySeekOnMeta);
      };
      el.addEventListener('loadedmetadata', applySeekOnMeta);

      try {
        await el.play();
        setIsPlaying(true);
        if (!track.id.startsWith('browser-')) {
          await getVoxClient().recordPlayStart(track.id).catch(() => {});
          options.onTrackUpdated?.();
        }
      } catch (err) {
        setIsPlaying(false);
        setPlaybackError(
          err instanceof Error
            ? `Impossible de lire ce fichier : ${err.message}`
            : 'Erreur de lecture audio locale.'
        );
      }
    },
    [ensureAudioElement, loadTranscriptForTrack, muted, volume, playbackSpeed, options]
  );

  const togglePlayPause = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !currentTrackRef.current) return;
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
        setPlaybackError(null);
      } catch (err) {
        setPlaybackError(err instanceof Error ? err.message : 'Lecture impossible');
      }
    } else {
      el.pause();
      setIsPlaying(false);
      await getVoxClient().updatePlaybackProgress(
        currentTrackRef.current.id,
        el.currentTime,
        Number.isFinite(el.duration) ? el.duration : currentTrackRef.current.durationSec,
        false
      );
    }
  }, []);

  const seek = useCallback((sec: number) => {
    const el = audioRef.current;
    if (!el) return;
    const maxD = Number.isFinite(el.duration) ? el.duration : currentTrackRef.current?.durationSec ?? 0;
    const clamped = Math.max(0, Math.min(sec, maxD || sec));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const skipBy = useCallback(
    (deltaSec: number) => {
      const el = audioRef.current;
      if (!el) return;
      seek((el.currentTime || 0) + deltaSec);
    },
    [seek]
  );

  const playNext = useCallback(
    async (fromEnded = false) => {
      const curr = currentTrackRef.current;
      const list = queueRef.current;
      if (!curr || list.length === 0) return;

      if (fromEnded && repeatRef.current === 'one') {
        seek(0);
        await audioRef.current?.play();
        setIsPlaying(true);
        return;
      }

      if (fromEnded && sleepRef.current?.type === 'end_of_track') {
        setSleepTimer(null);
        setIsPlaying(false);
        return;
      }

      if (shuffleRef.current && list.length > 1) {
        const candidates = list.filter((t) => t.id !== curr.id);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        await playTrack(pick, list, 0);
        return;
      }

      const idx = list.findIndex((t) => t.id === curr.id);
      if (idx >= 0 && idx + 1 < list.length) {
        await playTrack(list[idx + 1], list, 0);
      } else if (repeatRef.current === 'all' && list.length > 0) {
        await playTrack(list[0], list, 0);
      } else if (fromEnded) {
        setIsPlaying(false);
      }
    },
    [playTrack, seek]
  );

  const playPrev = useCallback(async () => {
    const el = audioRef.current;
    if (el && el.currentTime > 4) {
      seek(0);
      return;
    }
    const curr = currentTrackRef.current;
    const list = queueRef.current;
    if (!curr || list.length === 0) return;
    const idx = list.findIndex((t) => t.id === curr.id);
    if (idx > 0) {
      await playTrack(list[idx - 1], list, 0);
    } else if (repeatRef.current === 'all' && list.length > 0) {
      await playTrack(list[list.length - 1], list, 0);
    } else {
      seek(0);
    }
  }, [playTrack, seek]);

  const pauseLocalAudio = useCallback(() => {
    const el = audioRef.current;
    if (el && !el.paused) {
      el.pause();
      setIsPlaying(false);
    }
  }, []);

  const resumeLocalAudio = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !currentTrackRef.current) return false;
    if (!el.paused) return true;
    try {
      await el.play();
      setIsPlaying(true);
      setPlaybackError(null);
      return true;
    } catch {
      return false;
    }
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    setMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    getVoxClient().updateSettings({ playbackVolume: clamped }).catch(() => {});
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.volume = next ? 0 : volume;
      }
      return next;
    });
  }, [volume]);

  const setPlaybackSpeed = useCallback((rate: number) => {
    setSpeedState(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
    getVoxClient().updateSettings({ playbackSpeed: rate }).catch(() => {});
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffleState((prev) => {
      const next = !prev;
      getVoxClient().updateSettings({ shuffle: next }).catch(() => {});
      return next;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeatState((prev) => {
      const next: RepeatMode = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      getVoxClient().updateSettings({ repeatMode: next }).catch(() => {});
      return next;
    });
  }, []);

  const addToQueue = useCallback((tracksToAdd: AudioTrack[]) => {
    setQueue((prev) => {
      const existing = new Set(prev.map((t) => t.id));
      const added = tracksToAdd.filter((t) => !existing.has(t.id));
      return [...prev, ...added];
    });
  }, []);

  const removeFromQueue = useCallback((trackId: string) => {
    setQueue((prev) => prev.filter((t) => t.id !== trackId));
  }, []);

  const clearQueue = useCallback(() => {
    setQueue(currentTrackRef.current ? [currentTrackRef.current] : []);
  }, []);

  const startSleepMinutes = useCallback((minutes: number | null | 'end_of_track') => {
    if (minutes === null) setSleepTimer(null);
    else if (minutes === 'end_of_track') setSleepTimer({ type: 'end_of_track' });
    else setSleepTimer({ type: 'minutes', remainingSec: minutes * 60 });
  }, []);

  // Événements HTMLAudioElement
  useEffect(() => {
    const el = ensureAudioElement();

    const onTimeUpdate = () => {
      setCurrentTime(el.currentTime);
      const curr = currentTrackRef.current;
      if (curr && Math.abs(el.currentTime - lastSavedPosRef.current) >= 4) {
        lastSavedPosRef.current = el.currentTime;
        getVoxClient().updatePlaybackProgress(
          curr.id,
          el.currentTime,
          Number.isFinite(el.duration) ? el.duration : curr.durationSec,
          false
        );
      }
    };

    const onDurationChange = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };

    const onEnded = async () => {
      const curr = currentTrackRef.current;
      if (curr) {
        await getVoxClient().updatePlaybackProgress(
          curr.id,
          Number.isFinite(el.duration) ? el.duration : curr.durationSec ?? 0,
          Number.isFinite(el.duration) ? el.duration : curr.durationSec,
          true
        );
        options.onTrackUpdated?.();
      }
      playNext(true);
    };

    const onError = () => {
      setIsPlaying(false);
      setPlaybackError('Erreur de lecture : le fichier local est inaccessible ou corrompu.');
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('durationchange', onDurationChange);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('durationchange', onDurationChange);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [ensureAudioElement, playNext, options]);

  // Compte à rebours du minuteur de mise en veille
  useEffect(() => {
    if (!sleepTimer || sleepTimer.type !== 'minutes') return;
    const timer = setInterval(() => {
      setSleepTimer((prev) => {
        if (!prev || prev.type !== 'minutes') return prev;
        if (prev.remainingSec <= 1) {
          audioRef.current?.pause();
          setIsPlaying(false);
          return null;
        }
        return { type: 'minutes', remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [sleepTimer?.type]);

  return {
    currentTrack,
    setCurrentTrack,
    queue,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    playbackSpeed,
    shuffle,
    repeatMode,
    sleepTimer,
    playbackError,
    expanded,
    setExpanded,
    transcriptSegments,
    setTranscriptSegments,
    refreshTranscript: loadTranscriptForTrack,
    playTrack,
    togglePlayPause,
    pauseLocalAudio,
    resumeLocalAudio,
    seek,
    skipBy,
    playNext,
    playPrev,
    setVolume,
    toggleMute,
    setPlaybackSpeed,
    toggleShuffle,
    cycleRepeat,
    addToQueue,
    removeFromQueue,
    clearQueue,
    startSleepMinutes,
  };
}

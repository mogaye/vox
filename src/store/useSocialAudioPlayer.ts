import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoxPost } from '../types/vox';
import { getVoxMediaUrl } from '../utils/format';

export function useSocialAudioPlayer(options?: { onEnded?: () => void }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onEndedRef = useRef<(() => void) | undefined>(options?.onEnded);
  onEndedRef.current = options?.onEnded;
  const [activePost, setActivePost] = useState<VoxPost | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);

  const ensureEl = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.preload = 'metadata';
    }
    return audioRef.current;
  }, []);

  const pauseSocialAudio = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, []);

  const togglePostAudio = useCallback(
    async (post: VoxPost, onWillPlay?: () => void) => {
      const mediaPath = post.media.audio?.path;
      if (!mediaPath) return;
      const el = ensureEl();

      if (activePost?.id === post.id) {
        if (el.paused) {
          onWillPlay?.();
          await el.play().catch(() => {});
          setIsPlaying(true);
        } else {
          el.pause();
          setIsPlaying(false);
        }
        return;
      }

      onWillPlay?.();
      const url = getVoxMediaUrl(mediaPath);
      if (!url) return;
      setActivePost(post);
      setCurrentTime(0);
      setDuration(post.media.audio?.durationSec ?? 0);
      el.src = url;
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    },
    [activePost?.id, ensureEl]
  );

  const seekSocialAudio = useCallback((sec: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    setCurrentTime(el.currentTime);
  }, []);

  const setSocialVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0, Math.min(1, v));
      setVolume(clamped);
      const el = ensureEl();
      el.volume = clamped;
    },
    [ensureEl]
  );

  useEffect(() => {
    const el = ensureEl();
    const onTime = () => setCurrentTime(el.currentTime);
    const onDur = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
    };
    const onEnd = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      onEndedRef.current?.();
    };
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('durationchange', onDur);
    el.addEventListener('ended', onEnd);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('durationchange', onDur);
      el.removeEventListener('ended', onEnd);
    };
  }, [ensureEl]);

  return {
    activePost,
    isPlaying,
    currentTime,
    duration,
    volume,
    togglePostAudio,
    seekSocialAudio,
    setSocialVolume,
    pauseSocialAudio,
  };
}

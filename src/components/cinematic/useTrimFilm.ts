import { useCallback, useEffect, useRef, useState } from "react";
import { useSeekableFilm } from "./useSeekableFilm";

const source = "/trim/trim.mp4";
type Options = {
  progress: number;
  active: boolean;
  loadFilm: boolean;
  choose: (progress: number, immediate?: boolean) => void;
};

/** One timeline for scroll, slider, real-time playback and the optional 3D view. */
export function useTrimFilm({ progress, active, loadFilm, choose }: Options) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [requested, setRequested] = useState(false);
  const [decodeFailed, setDecodeFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const { src, failed: downloadFailed } = useSeekableFilm(!decodeFailed && (loadFilm || requested) ? source : undefined);
  const failed = decodeFailed || downloadFailed;
  const pendingStart = useRef<number | null>(null);

  // Keep at most one seek in flight. A completed seek gets the newest scroll
  // position, skipping intermediate frames after a fast flick.
  const sync = useCallback(() => {
    const video = ref.current;
    if (!active || !video || !video.paused || !video.duration || video.seeking || playing || !src) return;
    const time = progress * Math.max(0, video.duration - 1 / 40);
    if (Math.abs(time - video.currentTime) >= 1 / 40) video.currentTime = time;
  }, [active, playing, progress, src]);
  useEffect(sync, [sync]);

  const pause = useCallback(() => {
    pendingStart.current = null;
    const video = ref.current;
    if (video && !video.paused) video.pause();
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (!active || failed) pause();
  }, [active, failed, pause]);

  useEffect(() => {
    if (!src) setReady(false);
  }, [src]);

  // Play immediately on a tap when the film is available. If the tap also
  // starts the download, retain it until React has attached the seekable URL.
  const startPlayback = useCallback(() => {
    const video = ref.current;
    if (!video || !src || pendingStart.current === null) return;
    video.currentTime = pendingStart.current * (video.duration || 10.35);
    pendingStart.current = null;
    video.play().catch(() => setPlaying(false));
  }, [src]);
  useEffect(startPlayback, [startPlayback]);

  const toggle = () => {
    const video = ref.current;
    if (!video || failed) return;
    if (playing) return pause();
    // Save-Data and reduced-motion visitors opt in on this exact gesture.
    setRequested(true);
    const start = progress >= 0.995 ? 0 : progress;
    choose(start, true);
    pendingStart.current = start;
    setPlaying(true);
    startPlayback();
  };

  useEffect(() => {
    const video = ref.current;
    if (!video || !playing || !src) return;
    let id: number;
    const tick = () => {
      if (!video.paused && video.duration && !video.seeking) {
        choose(video.currentTime / video.duration, true);
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [choose, playing, src]);

  return {
    pause,
    toggle,
    playing,
    failed,
    ready,
    media: {
      ref,
      src,
      onLoadedMetadata: sync,
      onLoadedData: () => setReady(true),
      onSeeked: sync,
      onEnded: () => {
        choose(1, true);
        setPlaying(false);
      },
      onPause: () => setPlaying(false),
      onError: () => {
        setDecodeFailed(true);
        setPlaying(false);
      },
    },
  };
}

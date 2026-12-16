import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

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
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const src = !failed && (loadFilm || requested) ? source : undefined;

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
    const video = ref.current;
    if (video && !video.paused) video.pause();
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (!active || !src) pause();
    if (!src) setReady(false);
  }, [active, pause, src]);

  const toggle = () => {
    const video = ref.current;
    if (!video || failed) return;
    if (playing) return pause();
    // Save-Data and reduced-motion visitors opt in on this exact gesture.
    if (!src) {
      // Assign src only once through React. Reassigning the same src after play()
      // would restart the load and cancel the user's first tap on a phone.
      flushSync(() => setRequested(true));
    }
    const start = progress >= 0.995 ? 0 : progress;
    choose(start, true);
    video.currentTime = start * (video.duration || 10.35);
    setPlaying(true);
    video.play().catch(() => setPlaying(false));
  };

  useEffect(() => {
    const video = ref.current;
    if (!video || !playing) return;
    let id: number;
    const tick = () => {
      if (!video.paused && video.duration && !video.seeking) {
        choose(video.currentTime / video.duration, true);
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [choose, playing]);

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
        setFailed(true);
        setPlaying(false);
      },
    },
  };
}

import { useEffect, useRef, type RefObject } from "react";

/**
 * The first scroll takes over at the frame already on screen. Late arrivals
 * travel back through the shot. Native scrolling is never prevented or snapped.
 * Only one seek is in flight, even on a 120Hz touch screen.
 */
export function useFilmScroll(
  stage: RefObject<HTMLElement>,
  video: RefObject<HTMLVideoElement>,
  source: string | undefined,
  enabled: boolean,
  hold: RefObject<boolean>,
) {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current,
      rail = track.current,
      v = video.current;
    if (!el || !rail || !v || !enabled || !source) return;
    let frame = 0,
      target = 0,
      smooth = 0,
      last = 0,
      anchor = -1,
      position = 0,
      pin = 0,
      run = 1,
      height = 1;
    const measure = () => {
      pin = window.scrollY + rail.getBoundingClientRect().top - (parseFloat(getComputedStyle(el).top) || 0);
      height = el.offsetHeight;
      run = rail.offsetHeight - height;
    };
    function seek() {
      if (hold.current || document.hidden || v.seeking || anchor < 0 || !Number.isFinite(v.duration)) return;
      const to = anchor > v.duration * 0.55 ? 0 : v.duration - 0.04;
      // Resuming halfway up the track must not jump on the next gesture.
      const progress = Math.min(1, smooth);
      const delta = progress - position;
      const time = delta < 0
        ? anchor + (anchor - (to === 0 ? v.duration - 0.04 : 0)) * (delta / position)
        : anchor + (to - anchor) * (delta / Math.max(0.0001, 1 - position));
      if (Math.abs(v.currentTime - time) > 0.015) v.currentTime = Math.max(0, time);
    }
    const draw = (now: number) => {
      frame = 0;
      // Use elapsed time so a skipped frame cannot accumulate latency.
      const ease = 1 - Math.exp(-Math.max(1, now - last) / 58);
      last = now;
      smooth += (target - smooth) * ease;
      const done = Math.abs(target - smooth) < 0.0009;
      if (done) smooth = target;
      el.style.setProperty("--sweep", String(Math.min(1, smooth)));
      el.style.setProperty("--exit", String(Math.max(0, smooth - 1)));
      seek();
      if (!done) frame = requestAnimationFrame(draw);
    };
    const sync = () => {
      if (run <= 1) return;
      const travel = Math.max(0, window.scrollY - pin);
      const next = Math.min(1, travel / run) + Math.min(1, Math.max(0, (travel - run) / height));
      if (next === target && (next === 0 || next === 2 || anchor >= 0)) return;
      if (
        next > 0 &&
        next <= 2 &&
        !hold.current &&
        !document.hidden &&
        Number.isFinite(v.duration) &&
        (anchor < 0 || !v.paused)
      ) {
        anchor = v.currentTime;
        position = Math.min(1, target);
        v.pause();
      }
      target = next;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    const resize = () => {
      measure();
      sync();
    };
    const resume = () => {
      if (!v.paused) anchor = -1;
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(rail);
    observer?.observe(el);
    resize();
    v.addEventListener("loadedmetadata", sync);
    v.addEventListener("seeked", seek);
    v.addEventListener("play", resume);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", resize);
      v.removeEventListener("loadedmetadata", sync);
      v.removeEventListener("seeked", seek);
      v.removeEventListener("play", resume);
      el.style.removeProperty("--sweep");
      el.style.removeProperty("--exit");
    };
  }, [source, enabled, stage, video, hold]);
  return track;
}

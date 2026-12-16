import { useCallback, useEffect, useRef, useState } from "react";

// A browser may expose the interface but disallow GPU contexts. Probe once,
// at the first scene request, before downloading the renderer.
let supported: boolean | undefined;
export function hasWebGL2(): boolean {
  if (supported !== undefined) return supported;
  if (!window.WebGL2RenderingContext) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    supported = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    supported = false;
  }
  return supported;
}

type Network = EventTarget & { saveData?: boolean; effectiveType?: string };

/** After a drag or playback, the next scroll picks up from the selected frame. */
export function useScrollStudy(illustration: boolean) {
  const section = useRef<HTMLElement>(null);
  const [lite, setLite] = useState(
    () =>
      typeof window === "undefined" ||
      !window.matchMedia ||
      !window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(false);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [gpu, setGpu] = useState(false);
  // Visiting the time-lapse never initializes a WebGL context or downloads Three.js.
  useEffect(() => {
    if (near && illustration && !lite && !failed) setGpu(hasWebGL2());
    else setReady(false);
  }, [near, illustration, lite, failed]);
  const scroll = useRef(0);
  const anchor = useRef<{ at: number; value: number } | null>(null);
  const controller = useRef<((target: number, immediate: boolean) => void) | null>(null);
  const pose = useRef({ value: progress });
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setFailed(true), []);
  const choose = useCallback((value: number, immediate = false) => {
    anchor.current = { at: scroll.current, value };
    if (controller.current) controller.current(value, immediate);
    else setProgress((pose.current.value = value));
  }, []);

  useEffect(() => {
    const node = section.current;
    if (!node) return;
    if (!window.IntersectionObserver || !window.matchMedia) {
      const visible = () => setActive(!document.hidden);
      visible();
      document.addEventListener("visibilitychange", visible);
      return () => document.removeEventListener("visibilitychange", visible);
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: Network }).connection;
    const preferences = () => {
      const minimal =
        reduce.matches ||
        !!connection?.saveData ||
        /2g/.test(connection?.effectiveType ?? "");
      setLite(minimal);
      if (minimal) setReady(false);
    };
    preferences();
    reduce.addEventListener?.("change", preferences);
    connection?.addEventListener?.("change", preferences);
    let visible = false;
    const update = () => setActive(visible && !document.hidden);
    document.addEventListener("visibilitychange", update);
    const warm = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          preferences();
          setNear(true);
          warm.disconnect();
        }
      },
      { rootMargin: "0px 0px 200px 0px" },
    );
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) anchor.current = null;
      update();
    });
    warm.observe(node);
    observer.observe(node);
    return () => {
      warm.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      reduce.removeEventListener?.("change", preferences);
      connection?.removeEventListener?.("change", preferences);
    };
  }, []);

  useEffect(() => {
    const node = section.current;
    if (!node || lite || !near) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    // The critical route never imports the animation engine or the renderer.
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const current = pose.current;
        const render = () => setProgress(current.value);
        let manual: ReturnType<typeof gsap.to> | undefined;
        const follow = gsap.quickTo(current, "value", {
          duration: 0.25,
          ease: "power2.out",
          onUpdate: render,
        });
        const move = (value: number, immediate = false) => {
          follow.tween.pause();
          manual?.kill();
          if (immediate) {
            current.value = value;
            render();
            return;
          }
          manual = gsap.to(current, { value, duration: 0.68, ease: "power2.inOut", onUpdate: render });
        };
        controller.current = move;
        const stage = node.querySelector<HTMLElement>(".canopy-stage")!;
        // Match the native pin precisely, including the mobile toolbar and header.
        const pinned = () => getComputedStyle(stage).position === "sticky";
        const scrub = ({ progress: t }: { progress: number }) => {
          scroll.current = t;
          const from = anchor.current;
          if (from && t === from.at) return;
          let target = t;
          if (from) {
            target = t < from.at
              ? from.value * (t / from.at)
              : from.value + (1 - from.value) * ((t - from.at) / (1 - from.at));
          }
          manual?.kill();
          follow(target, current.value);
        };
        const trigger = ScrollTrigger.create({
          trigger: node,
          start: () => pinned() ? "top " + getComputedStyle(stage).top : "top 42%",
          end: () => pinned() ? "+=" + (node.offsetHeight - stage.offsetHeight) : "bottom 70%",
          onUpdate: scrub,
          onRefresh: scrub,
        });
        // A poster-only fallback can shorten the preceding hero without resizing
        // the viewport. Keep the trim aligned even if the hero MP4 fails late.
        const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => trigger.refresh());
        if (node.previousElementSibling) resize?.observe(node.previousElementSibling);
        cleanup = () => {
          resize?.disconnect();
          trigger.kill();
          gsap.killTweensOf(current);
          controller.current = null;
        };
      })
      .catch(() => {
        if (!cancelled) setLite(true);
      });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [near, lite]);

  return {
    section,
    active,
    progress,
    choose,
    ready: ready && !failed && !lite,
    loadScene: near && illustration && gpu && !lite && !failed,
    loadFilm: near && !lite,
    onReady,
    onError,
    lite,
  };
}

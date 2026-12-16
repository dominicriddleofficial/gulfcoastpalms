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

/** A native sticky section provides the scroll distance. An explicit choice
 * takes precedence until the visitor scrolls back out of this section. */
export function useScrollStudy() {
  const section = useRef<HTMLElement>(null);
  const [lite, setLite] = useState(
    () =>
      typeof window === "undefined" ||
      !window.matchMedia ||
      !window.IntersectionObserver ||
      !window.WebGL2RenderingContext ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(false);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const override = useRef(false);
  const controller = useRef<((target: number, immediate: boolean) => void) | null>(null);
  const pose = useRef({ value: progress });
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setFailed(true), []);
  const choose = useCallback((value: number, immediate = false) => {
    override.current = true;
    if (controller.current) controller.current(value, immediate);
    else setProgress((pose.current.value = value));
  }, []);

  useEffect(() => {
    const node = section.current;
    if (!node || !window.IntersectionObserver || !window.matchMedia) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: Network }).connection;
    let warmed = false;
    const preferences = () => {
      const minimal =
        !window.WebGL2RenderingContext ||
        reduce.matches ||
        !!connection?.saveData ||
        /2g/.test(connection?.effectiveType ?? "") ||
        (warmed && !hasWebGL2());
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
          warmed = true;
          preferences();
          setNear(true);
          warm.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) override.current = false;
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
        const trigger = ScrollTrigger.create({
          trigger: node,
          start: "top 28%",
          end: "bottom 105%",
          onUpdate: ({ progress: t }) => {
            if (!override.current) {
              manual?.kill();
              follow(t, current.value);
            }
          },
          onRefresh: ({ progress: t }) => {
            if (!override.current) {
              manual?.kill();
              follow(t, current.value);
            }
          },
        });
        cleanup = () => {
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
    loadScene: near && !lite && !failed,
    onReady,
    onError,
    lite,
  };
}

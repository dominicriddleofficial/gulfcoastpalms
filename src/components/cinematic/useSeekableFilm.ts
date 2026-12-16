import { useEffect, useState } from "react";

type Film = { src: string | undefined; failed: boolean };
const waiting: Film = { src: undefined, failed: false };

// Our production host serves these short films as whole files, even for
// byte-range requests. Chromium then reports a seekable duration of zero.
// A local object URL gives the decoder random access in one download.
export function useSeekableFilm(path: string | undefined): Film {
  const [film, setFilm] = useState<(Film & { path: string }) | null>(null);
  const supported = typeof URL.createObjectURL === "function" && typeof fetch === "function";
  useEffect(() => {
    setFilm(null);
    if (!path || !supported) return;
    const controller = new AbortController();
    const { signal } = controller;
    let url: string | undefined;
    async function load(file: string) {
      try {
        const response = await fetch(file, { signal });
        if (!response.ok) throw new Error("Film unavailable");
        const blob = await response.blob();
        if (signal.aborted) return;
        url = URL.createObjectURL(blob.type === "video/mp4" ? blob : blob.slice(0, blob.size, "video/mp4"));
        setFilm({ path: file, src: url, failed: false });
      } catch {
        if (!signal.aborted) setFilm({ path: file, src: undefined, failed: true });
      }
    }
    void load(path);
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path, supported]);
  if (!supported) return { src: path, failed: false };
  return film && film.path === path ? film : waiting;
}

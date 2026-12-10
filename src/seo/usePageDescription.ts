import { useEffect, useLayoutEffect } from "react";

const useHeadEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Reuse the initial HTML tag so the description survives route loading and hydration. */
export function usePageDescription(content: string | undefined) {
  useHeadEffect(() => {
    if (content === undefined) return;
    let tag = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.name = "description";
      document.head.appendChild(tag);
    }
    tag.removeAttribute("data-rh");
    if (tag.content !== content) tag.content = content;
  }, [content]);
}

import type { Plugin } from "vite";
import { cinematicPortraitPoster, cinematicPoster } from "../src/data/cinematicHero";

// The homepage also serves unmatched paths such as /platform/crew. Start
// both hints disabled, enabling only the matching cut on an actual home visit.
export function homeHeroPreload() {
  const hint = (media: string, candidates: string) =>
    `<link data-gcp-home-hero="${media}" rel="preload" as="image" type="image/avif" imagesrcset="${candidates}" imagesizes="100vw" fetchpriority="high" media="not all">`;
  return [
    hint("(max-width: 767px)", cinematicPortraitPoster.avif),
    hint("(min-width: 768px)", cinematicPoster.avif),
    `<script data-gcp-home-hero-enable>if(location.pathname.replace(/\\/+$/,"")===""){document.querySelectorAll("[data-gcp-home-hero]").forEach(function(link){link.media=link.getAttribute("data-gcp-home-hero");});}</script>`,
  ].join("\n");
}

export function homeImagePreloadPlugin(): Plugin {
  return {
    name: "home-image-preload",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        return html.replace(/<meta name="viewport"[^>]*>/i, viewport => `${viewport}\n${homeHeroPreload()}`);
      },
    },
  };
}

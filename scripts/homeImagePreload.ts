import type { Plugin } from "vite";
import sharp from "sharp";
import { heroDelivery, type HeroCandidate } from "../src/data/heroDelivery";

function attr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function homeHeroPreload(candidates: HeroCandidate[], override?: string) {
  const hero = heroDelivery(candidates, override);
  // The homepage HTML also serves unmatched staff URLs. Keep the preload
  // disabled until this blocking head script confirms the actual homepage.
  return `<link data-gcp-home-hero rel="preload" as="image" href="${attr(hero.src)}"${hero.srcSet ? ` imagesrcset="${attr(hero.srcSet)}"` : ""} imagesizes="${hero.sizes}" fetchpriority="high" media="not all">\n<script data-gcp-home-hero-enable>if(location.pathname.replace(/\\/+$/,"") === ""){document.querySelector('[data-gcp-home-hero]').media='all';}</script>`;
}

export function homeImagePreloadPlugin(override?: string): Plugin {
  return {
    name: "home-image-preload",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      async handler(html, context) {
        if (!context.bundle) return html;
        const candidates: HeroCandidate[] = [];
        for (const file of Object.values(context.bundle)) {
          if (file.type !== "asset" || !file.originalFileNames.some((name) => name.endsWith("src/assets/hero-palms.jpg"))) continue;
          const metadata = await sharp(Buffer.from(file.source)).metadata();
          if (metadata.width) candidates.push({ src: `/${file.fileName}`, width: metadata.width });
        }
        const markup = homeHeroPreload(candidates, override);
        return html.replace(/<meta name="viewport"[^>]*>/i, (viewport) => `${viewport}\n${markup}`);
      },
    },
  };
}
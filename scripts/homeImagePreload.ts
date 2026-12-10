import type { Plugin } from "vite";
import { heroDelivery, parseHeroCandidates, type HeroCandidate } from "../src/data/heroDelivery";

// Read the URL list that Vite actually emitted for the homepage picture.
// Other routes use the same original photo with different encodings at 1600px.
const heroSrcSetLiteral = /["'](\/assets\/hero-palms-[A-Za-z0-9_.-]+\.(?:webp|avif) \d+w(?:,\s*\/assets\/hero-palms-[A-Za-z0-9_.-]+\.(?:webp|avif) \d+w)+)["']/g;

function attr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function homeHeroPreload(candidates: HeroCandidate[], override?: string) {
  const hero = heroDelivery(candidates, override);
  // The homepage HTML also serves unmatched staff URLs. Keep the preload
  // disabled until this blocking head script confirms the actual homepage.
  const type = !override?.trim() && hero.src.endsWith(".avif") ? ' type="image/avif"' : "";
  return `<link data-gcp-home-hero rel="preload" as="image"${type} href="${attr(hero.src)}"${hero.srcSet ? ` imagesrcset="${attr(hero.srcSet)}"` : ""} imagesizes="${hero.sizes}" fetchpriority="high" media="not all">\n<script data-gcp-home-hero-enable>if(location.pathname.replace(/\\/+$/,"") === ""){document.querySelector('[data-gcp-home-hero]').media='all';}</script>`;
}

export function homeImagePreloadPlugin(override?: string): Plugin {
  return {
    name: "home-image-preload",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, context) {
        if (!context.bundle) return html;
        let candidates: HeroCandidate[] = [];
        if (!override?.trim()) {
          const sets = new Set<string>();
          for (const file of Object.values(context.bundle)) {
            if (file.type !== "chunk") continue;
            const hasHomeImage = Object.keys(file.modules).some((id) =>
              id.includes("src/data/assets.ts") || (id.includes("hero-palms.jpg?") && id.includes("as=srcset")));
            if (hasHomeImage) for (const match of file.code.matchAll(heroSrcSetLiteral)) sets.add(match[1]);
          }
          const avifSets = [...sets].filter(set => set.includes(".avif "));
          const primary = avifSets.length ? avifSets : [...sets];
          if (primary.length !== 1) throw new Error("Expected one emitted primary homepage hero srcset");
          candidates = parseHeroCandidates(primary[0]);
          const widths = new Set(candidates.map(({ width }) => width));
          if (widths.size !== candidates.length || candidates.some(({ src }) => !context.bundle?.[src.slice(1)])) {
            throw new Error("Homepage hero srcset has duplicate widths or a missing asset");
          }
        }
        const markup = homeHeroPreload(candidates, override);
        return html.replace(/<meta name="viewport"[^>]*>/i, (viewport) => `${viewport}\n${markup}`);
      },
    },
  };
}
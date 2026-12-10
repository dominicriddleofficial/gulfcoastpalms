/** Shared by the homepage and build-time preload: never preload a different image. */
export const HERO_SIZES = "100vw";
export const HERO_ALT = "Gulf Coast Palms — Professional Palm Tree Trimming and Removal in NW Florida";
export interface HeroCandidate { src: string; width: number }
export function heroDelivery(candidates: HeroCandidate[], override?: string) {
  const configured = override?.trim();
  if (configured) return { src: configured, srcSet: undefined, sizes: HERO_SIZES };
  const sorted = [...candidates].sort((a, b) => a.width - b.width);
  const fallback = sorted.find((image) => image.width === 1280) ?? sorted.at(-1);
  if (!fallback) throw new Error("Missing homepage hero candidates");
  return { src: fallback.src, srcSet: sorted.map((image) => `${image.src} ${image.width}w`).join(", "), sizes: HERO_SIZES };
}
export function parseHeroCandidates(srcSet: string): HeroCandidate[] {
  return srcSet.split(",").map((candidate) => {
    const [src, width] = candidate.trim().split(/\s+/);
    return { src, width: Number(width?.replace(/w$/, "")) };
  });
}
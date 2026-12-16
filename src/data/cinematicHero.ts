/** Hero copy shared by the React hero, the prerendered first view and SEO static content. */
export const heroServices = ["Tree Removal", "Palm Tree Trimming"] as const;
export const cinematicCopy = {
  eyebrow: "Florida’s Emerald Coast",
  title: heroServices.join(" & "),
  subheading: "Licensed and insured tree crews serving homes and businesses from Perdido Key to 30A.",
  quoteLabel: "Get a Free Quote",
  label: "Coastal flyover",
};

/** Preview header links (existing routes only). */
export const cinematicHeaderLinks = [
  { label: "Tree Services", to: "/services/tree-trimming-removal" },
  { label: "Palm Care", to: "/services/palm-tree-trimming" },
  { label: "Our work", to: "/jobs" },
  { label: "Service Areas", to: "/service-areas" },
  { label: "About", to: "/about" },
] as const;

/** Route of the hidden, noindex cinematic homepage preview. */
export const CINEMATIC_PREVIEW_PATH = "/preview/cinematic-home";

const frames = (widths: number[], format: string) =>
  widths.map(w => `/coastal/coast-${w}.${format} ${w}w`).join(", ");
const posters = (sizes: number[]) => ({
  avif: frames(sizes, "avif"),
  webp: frames(sizes, "webp"),
  jpg: frames(sizes, "jpg"),
});

export const cinematicPoster = {
  width: 1440, height: 810,
  ...posters([960, 1280, 1440]),
  fallback: "/coastal/coast-1280.jpg",
  alt: "Service visualization: golden sunlight on waterfront palms along the Florida coast",
};
export const cinematicPortraitPoster = {
  width: 720, height: 1280, ...posters([480, 720]),
};

export interface CinematicSource {
  /** Silent, correctly edited H.264 MP4 played at 1x. */
  mp4: string;
  /** Optional first-frame poster for this device's film. */
  poster?: string;
}

/** Single silent 30 fps edit per device, on a shared timeline. */
export const cinematicMedia: { mobile?: CinematicSource; desktop?: CinematicSource } = {
  mobile: { mp4: "/coastal/coast-portrait.mp4" },
  desktop: { mp4: "/coastal/coast.mp4" },
};
export const CINEMATIC_FILM_SECONDS = 7;
export const cinematicChapters = [
  { id: "canopy", start: 0, label: "Through the canopy" },
  { id: "shore", start: 3.5, label: "Along the water" },
] as const;

export type CinematicChapterId = (typeof cinematicChapters)[number]["id"];

/** Chapter active at a given media time; chapters must be sorted by start. */
export function chapterAt(time: number, chapters: ReadonlyArray<{ id: string; start: number }> = cinematicChapters): string {
  let current = chapters[0]?.id ?? "";
  for (const c of chapters) if (time >= c.start) current = c.id;
  return current;
}

const quoteHref = (service: string, source: string) => `/quote?${new URLSearchParams({ service, source }).toString()}`;

/** Two equal service paths; values match existing quote-form labels and SEO pages. */
export const cinematicServices = [
  {
    id: "tree",
    title: "Tree Removal",
    shortTitle: "Tree removal",
    detail: "Tree removal planned around your property.",
    quoteService: "Tree Removal",
    placement: "hero_cinematic_tree",
    quoteHref: quoteHref("Tree Removal", "hero_cinematic_tree"),
    pageHref: "/services/tree-removal",
  },
  {
    id: "palm",
    title: "Palm Tree Trimming",
    /** Compact label for short phones only; quote value is unchanged. */
    shortTitle: "Palm trimming",
    detail: "Careful trimming for a clean, natural canopy.",
    quoteService: "Palm Tree Trimming",
    placement: "hero_cinematic_palm",
    quoteHref: quoteHref("Palm Tree Trimming", "hero_cinematic_palm"),
    pageHref: "/services/palm-tree-trimming",
  },
] as const;

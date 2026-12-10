import avifSet from "@img/hero-palms.jpg?w=480;640;768;960;1280;1600;1920&format=avif&quality=40&as=srcset";
import heroSet from "@img/hero-palms.jpg?w=480;640;960;1280;1600;1920&format=webp&quality=53&as=srcset";
import { heroDelivery, parseHeroCandidates } from "./heroDelivery";

// Use the existing original photograph, optimized at build time rather than a
// runtime transform endpoint. A configured replacement wins in both HTML and JSX.
export const homepageHero = heroDelivery(parseHeroCandidates(heroSet), import.meta.env.VITE_HERO_IMAGE_URL);

export const homepageAvif = import.meta.env.VITE_HERO_IMAGE_URL?.trim() ? undefined : avifSet;

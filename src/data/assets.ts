import heroSet from "@img/hero-palms.jpg?w=480;640;960;1280;1600;1920&format=webp&quality=78&as=srcset";
import { heroDelivery, parseHeroCandidates } from "./heroDelivery";

// Use the existing original photograph, optimized at build time rather than a
// runtime transform endpoint. A configured replacement wins in both HTML and JSX.
export const homepageHero = heroDelivery(parseHeroCandidates(heroSet), import.meta.env.VITE_HERO_IMAGE_URL);

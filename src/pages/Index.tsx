import { lazy, Suspense, useEffect, useRef, useState } from "react";
import SEOHead from "@/components/SEOHead";
import { LocalBusinessJsonLd } from "@/components/JsonLd";
import Footer from "@/components/Footer";
import StickyContactBar from "@/components/StickyContactBar";
import CinematicHeader from "@/components/cinematic/CinematicHeader";
import CinematicHero from "@/components/cinematic/CinematicHero";
import "@/components/cinematic/cinematic.css";
import CoastalHome from "@/components/cinematic/CoastalHome";
import { CINEMATIC_PREVIEW_PATH } from "@/data/cinematicHero";

const ChatWidget = lazy(() => import("@/components/ChatWidget"));

// The floating launcher would overlap the two service links and the film
// controls on phones. Keep open conversations mounted when visitors scroll back.
function HomeChat() {
  const marker = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [inFilm, setInFilm] = useState(true);
  useEffect(() => {
    const section = marker.current?.parentElement?.querySelector(".trim-study");
    if (!section || !window.IntersectionObserver) {
      setLoaded(true);
      setInFilm(false);
      return;
    }
    const check = () => {
      const past = section.getBoundingClientRect().bottom <= window.innerHeight - 90;
      if (past) setLoaded(true);
      setInFilm(!past);
    };
    check();
    const observer = new IntersectionObserver(check, { rootMargin: "0px 0px -90px 0px", threshold: [0, 0.1] });
    observer.observe(section);
    window.addEventListener("resize", check);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
    };
  }, []);
  return (
    <div ref={marker} className="cine-chat" data-in-film={inFilm}>
      {loaded && <Suspense fallback={null}><ChatWidget /></Suspense>}
    </div>
  );
}

export function CinematicHome({ preview = false }: { preview?: boolean }) {
  return (
    <div className="cine-page min-h-screen flex flex-col overflow-x-clip">
      {preview ? (
        <SEOHead title="Cinematic homepage preview | Gulf Coast Palms" description="Internal preview." canonicalUrl={CINEMATIC_PREVIEW_PATH} noIndex />
      ) : (
        <>
          <SEOHead
            title="Gulf Coast Palms | Tree Services & Palm Care on the Emerald Coast"
            description="Tree trimming, tree removal, storm cleanup and palm care across Navarre, Pensacola, Destin and the Emerald Coast. Free quotes — (850) 910-1290."
            canonicalUrl="/"
          />
          <LocalBusinessJsonLd />
        </>
      )}
      <CinematicHeader />
      <main className="cine-main flex-1 overflow-x-clip">
        <CinematicHero />
        <CoastalHome publicHome={!preview} />
      </main>
      <Footer />
      <div className="cine-contact"><StickyContactBar /></div>
      {!preview && <HomeChat />}
    </div>
  );
}

export default function Index() {
  return <CinematicHome />;
}

import { ReactNode, Suspense, lazy, useEffect, useState } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import StickyContactBar from "./StickyContactBar";
import SeasonalBanner from "./home/SeasonalBanner";
import { LocalBusinessJsonLd } from "./JsonLd";

// ChatWidget is loaded lazily, AFTER the main thread is idle or after the
// user shows intent (scroll / pointer / touch). This keeps it off the
// initial critical path and out of the LCP measurement.
const ChatWidget = lazy(() => import("./ChatWidget"));

interface LayoutProps {
  children: ReactNode;
}

function useDeferredMount() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (mounted) return;
    let done = false;
    const trigger = () => {
      if (done) return;
      done = true;
      setMounted(true);
    };

    // 1) Mount on first user interaction (strongest signal).
    const events: Array<keyof WindowEventMap> = ["scroll", "pointerdown", "touchstart", "keydown"];
    events.forEach((ev) => window.addEventListener(ev, trigger, { once: true, passive: true }));

    // The launcher appears after five seconds on an untouched page.
    const fallback = window.setTimeout(trigger, 4500);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, trigger));
      window.clearTimeout(fallback);
    };
  }, [mounted]);
  return mounted;
}

const Layout = ({ children }: LayoutProps) => {
  const showChat = useDeferredMount();
  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <LocalBusinessJsonLd />
      <SeasonalBanner />
      <Navbar />
      <main className="flex-1 pb-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] md:pb-0 overflow-x-clip">
        {children}
      </main>
      <Footer />
      <StickyContactBar />
      {showChat && (
        <Suspense fallback={null}>
          <ChatWidget />
        </Suspense>
      )}
    </div>
  );
};

export default Layout;

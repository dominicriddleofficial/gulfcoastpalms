import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { trackPageView, handleTrackedClick } from "@/lib/analytics";

const RouteTracker = () => {
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);
  // One delegated listener records every public call/text tap exactly once.
  useEffect(() => {
    const early = (window as Window & { __gcpEarlyContact?: { capture: EventListener; events: Event[] } }).__gcpEarlyContact;
    if (early) {
      document.removeEventListener("click", early.capture, true);
      early.events.splice(0).forEach(handleTrackedClick);
    }
    document.addEventListener("click", handleTrackedClick, { capture: true });
    return () => document.removeEventListener("click", handleTrackedClick, { capture: true } as EventListenerOptions);
  }, []);
  useEffect(() => {
    const path = location.pathname;
    let manifestHref = "/manifest.json";
    let appleTitle = "Gulf Coast Palms";
    let themeColor = "#1a5c38";
    if (path.startsWith("/platform")) {
      manifestHref = "/platform-manifest.json";
      appleTitle = "Field Ops";
      themeColor = "#1B5E20";
    }
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (link && link.getAttribute("href") !== manifestHref) {
      link.setAttribute("href", manifestHref);
    }
    const apple = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    if (apple && apple.getAttribute("content") !== appleTitle) {
      apple.setAttribute("content", appleTitle);
    }
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (theme && theme.getAttribute("content") !== themeColor) {
      theme.setAttribute("content", themeColor);
    }
  }, [location.pathname]);
  return null;
};

export default RouteTracker;

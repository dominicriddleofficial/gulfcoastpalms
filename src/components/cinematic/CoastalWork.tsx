import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

const ProjectCarousel = lazy(() => import("./ProjectCarousel").catch(() => ({ default: () => null })));

// Reserve the photo strip, but keep its motion library and photos out of the hero load.
export default function CoastalWork() {
  const section = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!section.current || !window.IntersectionObserver) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: "800px" });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  const placeholder = <div className="coastal-track" aria-hidden />;
  return (
    <section ref={section} className="coastal-work" aria-label="Our work" aria-roledescription="carousel">
      <div className="canopy-row">
        <h2 className="canopy-type">
          Along the <em>coast.</em>
        </h2>
        <Link className="canopy-link" to="/jobs">
          All project photos <ArrowUpRight size={18} />
        </Link>
      </div>
      <Suspense fallback={placeholder}>{near ? <ProjectCarousel /> : placeholder}</Suspense>
    </section>
  );
}

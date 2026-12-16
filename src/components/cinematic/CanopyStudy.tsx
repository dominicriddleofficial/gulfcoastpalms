import { useCallback, lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { cinematicServices } from "@/data/cinematicHero";
import { useScrollStudy } from "./useScrollStudy";
import before from "@/assets/cinematic/palm-before.webp";
import after from "@/assets/cinematic/palm-after.webp";

const Tree = lazy(() => import("./palm/PalmScene").catch(() => ({ default: () => null })));
const palm = cinematicServices[1];

export default function CanopyStudy() {
  const { section, progress, active, ready, lite, loadScene, onReady, onError, choose } = useScrollStudy();
  const [still, setStill] = useState(false);
  const [breeze, setBreeze] = useState(false);
  const showTree = useCallback(
    (wind: boolean) => {
      setBreeze(wind);
      onReady();
    },
    [onReady],
  );
  const trimmed = progress >= 0.5;
  return (
    <section className="canopy-study" data-lite={lite} ref={section} aria-labelledby="trim-title">
      <div className="canopy-stage">
        <div className="canopy-notes">
          <p className="cine-eyebrow">Palm trimming</p>
          <h2 className="canopy-type" id="trim-title">
            Keep the <em>green.</em>
          </h2>
          <p>
            Dry fronds hang below the crown. We remove them and leave the healthy green growth that feeds your
            palm.
          </p>
          <Link
            className="canopy-link"
            to={palm.quoteHref}
            data-track-cta="quote_request"
            data-track-placement={palm.placement}
          >
            Get a palm trimming quote <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="canopy-specimen" data-ready={ready} aria-hidden>
          {!ready && <img src={trimmed ? after : before} alt="" loading="lazy" width="900" height="900" />}
          {loadScene && (
            <Suspense fallback={null}>
              <Tree active={active && !still} progress={progress} onReady={showTree} onError={onError} />
            </Suspense>
          )}
        </div>
        <div className="canopy-compare">
          <div className="canopy-range">
            <button type="button" aria-pressed={!trimmed} onClick={() => choose(0)}>
              Before
            </button>
            <input
              aria-label="Palm trimming comparison"
              type="range"
              min="0"
              max="100"
              step="1"
              aria-valuetext={trimmed ? "Trimmed crown" : "Untrimmed crown"}
              value={Math.round(progress * 100)}
              onChange={(e) => choose(Number(e.target.value) / 100, true)}
              style={{ backgroundSize: progress * 100 + "% 2px,100% 2px" }}
            />
            <button type="button" aria-pressed={trimmed} onClick={() => choose(1)}>
              After
            </button>
          </div>
          <span>Canary Island date palm · Illustration</span>
        </div>
        {ready && breeze && (
          <button
            className="canopy-breeze"
            type="button"
            onClick={() => setStill(!still)}
            aria-label={still ? "Resume palm breeze" : "Pause palm breeze"}
          >
            {still ? <Play size={16} /> : <Pause size={16} />}
          </button>
        )}
      </div>
    </section>
  );
}

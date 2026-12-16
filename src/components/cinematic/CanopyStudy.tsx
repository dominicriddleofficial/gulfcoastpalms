import { useCallback, lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Box, Film, Pause, Play, RotateCcw } from "lucide-react";
import { cinematicServices } from "@/data/cinematicHero";
import { useScrollStudy } from "./useScrollStudy";
import { useTrimFilm } from "./useTrimFilm";
import before from "@/assets/cinematic/palm-before.webp";
import after from "@/assets/cinematic/palm-after.webp";
import "./trim-film.css";

const Tree = lazy(() => import("./palm/PalmScene").catch(() => ({ default: () => null })));
const palm = cinematicServices[1];

export default function CanopyStudy() {
  const [illustration, setIllustration] = useState(false);
  const study = useScrollStudy(illustration);
  const { section, progress, active, ready, lite, loadScene, onReady, onError, choose } = study;
  const film = useTrimFilm({ ...study, active: active && !illustration });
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
  const replay = progress >= 0.995;
  const seconds = String(Math.floor(progress * 10.35)).padStart(2, "0");
  const adjust = (t: number, immediate = false) => {
    film.pause();
    choose(t, immediate);
  };
  const view = (tree: boolean) => {
    if (tree !== illustration) {
      film.pause();
      setIllustration(tree);
    }
  };
  return (
    <section className="canopy-study trim-study" data-lite={lite} ref={section} aria-labelledby="trim-title">
      <div className="canopy-stage">
        <div className="canopy-notes">
          <p className="cine-eyebrow">Palm trimming</p>
          <h2 className="canopy-type" id="trim-title">
            Keep the <em>green.</em>
          </h2>
          <p>We remove dry fronds and leave the healthy green growth that feeds your palm.</p>
          <Link
            className="canopy-link"
            to={palm.quoteHref}
            data-track-cta="quote_request"
            data-track-placement={palm.placement}
          >
            Get a palm trimming quote <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="trim-switch" role="group" aria-label="Palm trimming view">
          <button type="button" aria-pressed={!illustration} onClick={() => view(false)}>
            <Film size={16} aria-hidden /> {film.failed ? "Photos" : "Time-lapse"}
          </button>
          <button type="button" aria-pressed={illustration} onClick={() => view(true)}>
            <Box size={17} aria-hidden /> 3D palm
          </button>
        </div>
        <div className="trim-scene">
          <div className="trim-film" hidden={illustration}>
            <div
              className="trim-lens"
              style={{ transform: lite ? undefined : `scale(${1 + 0.12 * Math.sin(progress * Math.PI)})` }}
            >
              {!film.ready && (
                <img src={trimmed ? "/trim/after.webp" : "/trim/before.webp"} alt={trimmed ? "Trimmed palm with a green crown" : "Palm with dry fronds below the crown"} loading="lazy" width="612" height="1088" />
              )}
              <video {...film.media} muted playsInline preload="auto" aria-label="A crew clears the skirt of dry fronds from a palm tree" />
            </div>
            {!film.failed && (
              <div className="trim-playback">
                <button
                  type="button"
                  aria-label={film.playing ? "Pause time-lapse" : replay ? "Replay time-lapse" : "Play time-lapse"}
                  onClick={film.toggle}
                >
                  {film.playing ? <Pause size={17} /> : replay ? <RotateCcw size={18} /> : <Play size={17} fill="currentColor" />}
                </button>
                <span aria-hidden>0:{seconds} <span>/ 0:10</span></span>
              </div>
            )}
          </div>
          {illustration && (
            <div className="canopy-specimen" data-ready={ready} aria-hidden>
              {!ready && <img src={trimmed ? after : before} alt="" loading="lazy" width="900" height="900" />}
              {loadScene && (
                <Suspense fallback={null}>
                  <Tree active={active && !still} progress={progress} onReady={showTree} onError={onError} />
                </Suspense>
              )}
            </div>
          )}
        </div>
        <div className="canopy-compare">
          <div className="canopy-range">
            <button type="button" aria-pressed={!trimmed} onClick={() => adjust(0)}>
              Before
            </button>
            <input
              aria-label="Palm trimming comparison"
              type="range"
              min="0"
              max="100"
              step="1"
              aria-valuetext={!illustration && film.ready ? `${Math.round(progress * 100)}% through time-lapse` : trimmed ? "Trimmed crown" : "Untrimmed crown"}
              value={Math.round(progress * 100)}
              onChange={(e) => adjust(Number(e.target.value) / 100, true)}
              style={{ backgroundSize: progress * 100 + "% 2px,100% 2px" }}
            />
            <button type="button" aria-pressed={trimmed} onClick={() => adjust(1)}>
              After
            </button>
          </div>
          <span>{illustration ? "Canary Island date palm · Illustration" : lite || film.failed ? "Drag to compare the trim" : "Scroll or drag to follow the trim"}</span>
        </div>
        {illustration && ready && breeze && (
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

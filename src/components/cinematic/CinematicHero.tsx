import { useCallback } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Pause, Play, RotateCcw, Star } from "lucide-react";
import QuoteRequestButton from "@/components/cta/QuoteRequestButton";
import { aggregateRating, GOOGLE_BUSINESS_URL } from "@/data/reviews";

import {
  cinematicChapters,
  cinematicCopy,
  cinematicMedia,
  cinematicPortraitPoster,
  cinematicPoster,
  cinematicServices,
  type CinematicSource,
  heroServices,
} from "@/data/cinematicHero";
import { useFilmScroll } from "./useFilmScroll";
import { useCinematicPlayer } from "./useCinematicPlayer";

const MOBILE = "(max-width: 767px)";

interface Props {
  /** Defaults to the coastal camera pass in cinematicHero. */
  media?: { mobile?: CinematicSource; desktop?: CinematicSource };
}

const CinematicHero = ({ media = cinematicMedia }: Props) => {
  const p = useCinematicPlayer({ ...media, chapters: cinematicChapters });
  const ended = p.state === "ended";
  // Reserve the flight length on the first render, before the comparison
  // installs its proximity observer. This keeps its video off the critical path.
  const awaitingSource = !p.source && Boolean(media.mobile || media.desktop);
  const enhanced = p.hasMedia && !p.stillOnly;
  const track = useFilmScroll(
    p.containerRef,
    p.videoRef,
    p.videoMounted ? p.source?.mp4 : undefined,
    enhanced,
    p.manualPause,
  );
  const chapterLabel = cinematicChapters.find((c) => c.id === p.chapter)?.label;
  const { onPosterSettled } = p;

  // Cached images may finish before React attaches onLoad.
  // The film may start only after the poster is actually decoded (or has failed).
  const settle = useCallback(
    (img: HTMLImageElement) => {
      if (typeof img.decode !== "function") {
        onPosterSettled();
        return;
      }
      img
        .decode()
        .catch(() => undefined)
        .finally(onPosterSettled);
    },
    [onPosterSettled],
  );
  const posterRef = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth > 0) settle(img);
    },
    [settle],
  );

  return (
    <div ref={track} className="cine-flight" data-scrub={awaitingSource || enhanced}>
      <section
        ref={(el) => {
          p.containerRef.current = el;
        }}
        aria-labelledby="cinematic-hero-title"
        className="cine-hero relative isolate overflow-hidden bg-palm-dark text-palm-sand"
      >
        <div className="cine-media pointer-events-none" aria-hidden={false}>
          <picture>
            <source media={MOBILE} type="image/avif" srcSet={cinematicPortraitPoster.avif} sizes="100vw" />
            <source media={MOBILE} type="image/webp" srcSet={cinematicPortraitPoster.webp} sizes="100vw" />
            <source media={MOBILE} srcSet={cinematicPortraitPoster.jpg} sizes="100vw" />
            <source type="image/avif" srcSet={cinematicPoster.avif} sizes="100vw" />
            <source type="image/webp" srcSet={cinematicPoster.webp} sizes="100vw" />
            <img
              ref={posterRef}
              src={cinematicPoster.fallback}
              srcSet={cinematicPoster.jpg}
              sizes="100vw"
              alt={cinematicPoster.alt}
              width={cinematicPoster.width}
              height={cinematicPoster.height}
              {...{ fetchpriority: "high" }}
              loading="eager"
              decoding="async"
              onLoad={(e) => settle(e.currentTarget)}
              onError={onPosterSettled}
              className="cine-frame"
            />
          </picture>
          <canvas
            ref={(el) => {
              p.snapshotRef.current = el;
            }}
            aria-hidden="true"
            className="cine-frame"
            style={{ visibility: p.swapping ? "visible" : "hidden" }}
          />
          {p.videoMounted && p.source && (
            <video
              key={p.source.mp4}
              ref={(el) => {
                p.videoRef.current = el;
              }}
              data-testid="cinematic-video"
              data-frame-shown={p.showVideo ? "true" : "false"}
              className={`cine-frame absolute inset-0 transition-opacity duration-150 ${p.showVideo ? "opacity-100" : "opacity-0"}`}
              src={p.source.mp4}
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              {...p.handlers}
            />
          )}
          <div className="cine-scrim" aria-hidden="true" />
        </div>

        <div className="cine-content">
          <div className="cine-copy">
            <p className="cine-eyebrow">{cinematicCopy.eyebrow}</p>
            <h1 id="cinematic-hero-title" className="cine-title">
              {heroServices[0]} &amp; <em>{heroServices[1]}</em>
            </h1>
            <p className="cine-sub">{cinematicCopy.subheading}</p>
            <div className="cine-actions">
              <QuoteRequestButton source="hero_cinematic_main" className="cine-quote">
                {cinematicCopy.quoteLabel}
              </QuoteRequestButton>
              <span className="cine-badge">
                <a href={GOOGLE_BUSINESS_URL} target="_blank" rel="noopener noreferrer">
                  <Star size={16} aria-hidden fill="currentColor" />
                  <span>{aggregateRating.score.toFixed(1)}</span>
                  <small>{aggregateRating.count} Google Reviews</small>
                </a>
              </span>
            </div>
          </div>

          <nav aria-label="Choose a service" className="cine-journey">
            {cinematicServices.map((service, i) => (
              <Link
                key={service.id}
                to={service.quoteHref}
                data-track-cta="quote_request"
                data-track-placement={service.placement}
                className="cs-card"
              >
                <small aria-hidden>0{i + 1}</small>
                <span className="cine-card-full">{service.title}</span>
                <span className="cine-card-short">{service.shortTitle}</span>
                <span className="sr-only"> free quote</span>
                <ArrowUpRight size={17} aria-hidden />
              </Link>
            ))}
          </nav>
        </div>
        <div className="cine-player">
          <div className="cine-player-row">
            <p className="cine-label">
              {enhanced ? "Scroll to explore" : cinematicCopy.label}
              {p.showVideo && chapterLabel && <span className="cine-chapter"> · {chapterLabel}</span>}
            </p>
            {p.hasMedia &&
              (ended ? (
                <button type="button" onClick={p.replay} className="cine-ctrl" aria-label="Replay film">
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="sr-only">Replay</span>
                </button>
              ) : p.state === "playing" || p.state === "loading" ? (
                <button type="button" onClick={p.pause} className="cine-ctrl" aria-label="Pause film">
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="sr-only">Pause</span>
                </button>
              ) : (
                <button type="button" onClick={p.play} className="cine-ctrl" aria-label="Play film">
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="sr-only">Play</span>
                </button>
              ))}
          </div>
          {p.hasMedia && (
            <div className="cine-progress" aria-hidden="true">
              <span
                ref={(el) => {
                  p.progressRef.current = el;
                }}
                className="cine-progress-fill"
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default CinematicHero;

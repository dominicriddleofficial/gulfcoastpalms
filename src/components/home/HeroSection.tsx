import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { homepageHero, homepageAvif } from "@/data/assets";
import { HERO_ALT } from "@/data/heroDelivery";
import { publicMarketing } from "@/data/publicMarketing";
import HeroReviewBadge from "@/components/home/HeroReviewBadge";
import { GCP_BUSINESS, TEL_HREF } from "@/lib/business-info";
import QuoteRequestButton from "@/components/cta/QuoteRequestButton";

const HeroSection = () => {
  return (
    <section className="relative min-h-[65vh] md:min-h-[70vh] flex items-center justify-center overflow-hidden pt-6 pb-10 md:pt-12 md:pb-16">
      <div className="absolute inset-0">
        <picture>
          {homepageAvif && <source type="image/avif" srcSet={homepageAvif} sizes={homepageHero.sizes} />}
          <img
            src={homepageHero.src}
            srcSet={homepageHero.srcSet}
            sizes={homepageHero.sizes}
            alt={HERO_ALT}
            className="w-full h-full object-cover"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            width={1920}
            height={1080}
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-b from-palm-dark/70 via-palm-dark/50 to-palm-dark/80" />
      </div>

      <div className="relative z-10 container mx-auto px-4 text-center">
        <div className="inline-flex items-center gap-2 mb-4 md:mb-5 px-3 md:px-4 py-1.5 rounded-full bg-palm-gold/12 border border-palm-gold/40 backdrop-blur-sm"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-palm-gold" aria-hidden />
          <span className="font-body text-palm-gold font-semibold uppercase tracking-[0.18em] text-[10.5px] md:text-[12px]">
            Serving Perdido Key to 30A
          </span>
        </div>
        <h1 className="font-display text-[38px] sm:text-5xl md:text-6xl max-w-4xl mx-auto font-bold text-primary-foreground leading-[1.1] md:leading-tight mb-4"
        >
          {publicMarketing.heroHeading}
        </h1>
        <p className="font-body text-sm md:text-lg text-palm-sand/80 max-w-2xl mx-auto mb-4"
        >
          {publicMarketing.heroText}
        </p>
        {/* Review badge — above CTA on mobile */}
        <div className="mb-3 md:hidden"
        >
          <HeroReviewBadge compact />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-row gap-3 sm:gap-4 justify-center items-center"
        >
          <QuoteRequestButton
            source="hero"
            className="col-span-2 w-full sm:w-auto md:px-8 md:py-4 md:text-lg shadow-brand hover:-translate-y-0.5 transition-transform"
          >
            Get a Free Quote Online
          </QuoteRequestButton>
          <Link
            to="/services/tree-trimming-removal"
            className="inline-flex items-center justify-center gap-2 px-3 sm:px-8 py-4 rounded-xl border border-primary-foreground/25 bg-primary-foreground/5 backdrop-blur-sm text-primary-foreground font-body font-semibold text-base sm:text-lg hover:bg-primary-foreground/12 hover:border-primary-foreground/50 transition-all"
          >
            Tree Services
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link to="/services/palm-tree-trimming" className="inline-flex items-center justify-center gap-2 px-3 sm:px-8 py-4 rounded-xl border border-primary-foreground/25 bg-primary-foreground/5 text-primary-foreground font-body font-semibold text-base sm:text-lg hover:bg-primary-foreground/12 transition-colors">
            Palm Care <ArrowRight className="w-5 h-5" />
          </Link>
        </div>

        {/* Secondary call link (mobile + desktop) */}
        <div className="mt-3"
        >
          <a
            href={TEL_HREF}
            className="inline-block font-body text-sm text-palm-sand/75 hover:text-primary-foreground underline-offset-4 hover:underline transition-colors"
          >
            or call <span className="font-semibold text-primary-foreground">{GCP_BUSINESS.phoneDisplay}</span>
          </a>
        </div>

        {/* Review badge — below buttons on desktop */}
        <div className="mt-6 hidden md:block"
        >
          <HeroReviewBadge />
        </div>

        {/* Emergency banner */}
        <div className="mt-6 md:mt-6"
        >
          <Link
            to="/emergency-palm-service"
            className="inline-flex items-center gap-1.5 md:gap-2 px-3 md:px-5 py-1.5 md:py-2 rounded-full bg-destructive/15 border border-destructive/40 backdrop-blur-sm text-primary-foreground font-body text-xs md:text-sm font-semibold hover:bg-destructive/25 transition-colors"
          >
            <span className="inline-block w-2 h-2 rounded-full bg-destructive animate-pulse" aria-hidden />
            Hurricane Season — Emergency Service
            <span className="hidden md:inline"> Available</span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;

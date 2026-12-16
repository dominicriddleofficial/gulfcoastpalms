import { Link } from "react-router-dom";
import { ArrowUpRight, Plus, Star } from "lucide-react";
import { serviceGroups } from "@/data/services";
import { homeFaqs } from "@/data/homeFaq";
import { FAQPageJsonLd } from "@/components/JsonLd";
import { reviews, aggregateRating, GOOGLE_BUSINESS_URL } from "@/data/reviews";
import { SMS_HREF } from "@/lib/business-info";
import QuoteRequestButton from "@/components/cta/QuoteRequestButton";
import SeasonalBanner from "@/components/home/SeasonalBanner";
import VideoTestimonials from "@/components/home/VideoTestimonials";
import ServiceAreaMap from "@/components/home/ServiceAreaMap";
import CoastalWork from "./CoastalWork";
import CanopyStudy from "./CanopyStudy";
import "./coastal.css";

export default function CoastalHome({ publicHome = false }: { publicHome?: boolean }) {
  return (
    <>
      <CanopyStudy />
      {publicHome && <SeasonalBanner />}
      <section className="coastal-menu" aria-label="Tree and palm services">
        <div>
          <p className="cine-eyebrow">What we do</p>
          <h2 className="canopy-type">
            From the roots <em>to the crown.</em>
          </h2>
          <p>
            Our Navarre Beach crews work on oaks, pines and palms. We check access, nearby structures and
            cleanup needs before putting your scope in writing.
          </p>
          <Link className="canopy-link" to="/services">
            Explore all services <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="coastal-directory">
          {serviceGroups.map((group, i) => (
            <details key={group.label} open={i === 0}>
              <summary>
                <small>0{i + 1}</small>
                {group.label}
                <Plus size={21} />
              </summary>
              <nav aria-label={group.label}>
                {group.links.map((l) => (
                  <Link key={l.to} to={l.to}>
                    {l.label}
                    <ArrowUpRight size={16} />
                  </Link>
                ))}
                {i === 2 && (
                  <Link to="/commercial">
                    Commercial properties <ArrowUpRight size={16} />
                  </Link>
                )}
              </nav>
            </details>
          ))}
        </div>
      </section>
      <CoastalWork />
      <section className="coastal-reviews">
        <p className="cine-eyebrow">
          <Star size={15} fill="currentColor" />
          {aggregateRating.score.toFixed(1)} from {aggregateRating.count} Google reviews
        </p>
        <div>
          {reviews.map((r) => (
            <figure key={r.name}>
              <blockquote>“{r.text}”</blockquote>
              <figcaption>{r.name}</figcaption>
            </figure>
          ))}
        </div>
        <a className="canopy-link" href={GOOGLE_BUSINESS_URL} rel="noopener noreferrer" target="_blank">
          Read reviews on Google <ArrowUpRight size={18} />
        </a>
      </section>
      <VideoTestimonials />
      <div className="coastal-areas">
        <ServiceAreaMap deferMap />
      </div>
      <section className="coastal-menu coastal-faq">
        <div>
          <p className="cine-eyebrow">Before we visit</p>
          <h2 className="canopy-type">
            Planning <em>your project.</em>
          </h2>
          <Link className="canopy-link" to="/learn">
            Read our care guides <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="coastal-directory">
          {homeFaqs.slice(0, 6).map((item) => (
            <details key={item.q}>
              <summary>
                {item.q}
                <Plus size={18} />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
          <details className="more-questions">
            <summary>
              More questions <Plus size={18} />
            </summary>
            {homeFaqs.slice(6).map((item) => (
              <details key={item.q}>
                <summary>
                  {item.q}
                  <Plus size={18} />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </details>
        </div>
        <FAQPageJsonLd questions={homeFaqs} />
      </section>
      <section className="coastal-close">
        <img src="/canopy-mark.svg" width="66" height="66" alt="" />
        <h2 className="canopy-type">
          Show us <em>your trees.</em>
        </h2>
        <p>Send a photo from a safe spot or tell us about your property for a free quote.</p>
        <div className="cine-actions">
          <QuoteRequestButton source="home_services" className="cine-quote" />
          <a className="canopy-link" data-track-placement="footer" href={SMS_HREF}>
            Text a photo <ArrowUpRight size={18} />
          </a>
        </div>
      </section>
    </>
  );
}

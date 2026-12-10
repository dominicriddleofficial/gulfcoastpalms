import { Link } from "react-router-dom";
import { Phone, MessageSquare, MapPin } from "lucide-react";
import { locations } from "@/data/locations";
import { serviceGroups } from "@/data/services";
import { companyLinks, policyLinks, publicResourceLinks } from "@/data/publicNavigation";
import { GOOGLE_REVIEW_URL, aggregateRating } from "@/data/reviews";
import { trackEvent } from "@/lib/analytics";
import { GCP_BUSINESS, TEL_HREF, SMS_HREF } from "@/lib/business-info";

const Footer = () => {
  return (
    <footer className="bg-palm-dark text-primary-foreground">
      <div className="container mx-auto section-padding">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12">
          <div>
            <h3 className="text-2xl font-display font-bold text-palm-light mb-4">
              Gulf Coast Palms
            </h3>
            <p className="font-body text-palm-sand/70 leading-relaxed">
              Tree Services &amp; Palm Care for Florida's Gulf Coast.
              Over a thousand properties served across the Emerald Coast · {aggregateRating.count} Google reviews.
            </p>
          </div>

          <div>
            <h4 className="font-display font-bold text-lg mb-4">Services</h4>
            <nav className="flex flex-col gap-2">
              {serviceGroups.map((group) => <div key={group.label} className="flex flex-col gap-2">
                <p className="font-body font-semibold text-palm-gold text-sm mt-2">{group.label}</p>
                {group.links.map((link) => (
                <Link key={link.to} to={link.to} className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">
                  {link.label}
                </Link>
              ))}</div>)}
              <Link to="/palm-tree-maintenance-plans" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">
                Maintenance Plans
              </Link>
            </nav>
          </div>

          <div>
            <h4 className="font-display font-bold text-lg mb-4">Quick Links</h4>
            <nav className="flex flex-col gap-2">
              <Link to="/" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Home</Link>
              <Link to="/quote" data-track-cta="quote_request" data-track-placement="footer" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Request a Free Quote</Link>
              <Link to="/jobs" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Jobs Completed</Link>
              <Link to="/about" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">About Us</Link>
              <Link to="/palm-trees/types" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Palm Tree Types</Link>
              <Link to="/palm-trees/buy" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Buy Palm Trees</Link>
              <Link to="/palm-tree-cost" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Palm Tree Cost</Link>
              {publicResourceLinks.map(({ label, href }) => <Link key={href} to={href} className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">{label}</Link>)}
              <Link to="/commercial" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Commercial & Property Managers</Link>
              {companyLinks.map(({ label, href }) => (
                <Link key={href} to={href} className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">{label}</Link>
              ))}
              <Link to="/payments" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">Payments</Link>
              <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">
                Leave Us a Review ⭐
              </a>
              {policyLinks.map(({ label, href }) => (
                <Link key={href} to={href} className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">{label}</Link>
              ))}
            </nav>
          </div>

          <div>
            <h4 className="font-display font-bold text-lg mb-4">Service Areas</h4>
            <nav className="flex flex-col gap-2">
              {locations.map((loc) => (
                <Link key={loc.slug} to={`/${loc.slug}`} className="font-body text-palm-sand/70 hover:text-palm-light transition-colors text-sm">
                  {loc.city}, {loc.state}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <h4 className="font-display font-bold text-lg mb-4">Contact Us</h4>
            <div className="flex flex-col gap-3">
              <a
                href={TEL_HREF}
                data-track-placement="footer"
                className="inline-flex items-center gap-2 font-body text-palm-sand/70 hover:text-palm-light transition-colors"
              >
                <Phone className="w-4 h-4" /> {GCP_BUSINESS.phoneDisplay}
              </a>
              <a href={SMS_HREF} data-track-placement="footer" className="inline-flex items-center gap-2 font-body text-palm-sand/70 hover:text-palm-light transition-colors">
                <MessageSquare className="w-4 h-4" /> Text Us a Photo
              </a>
              <p className="inline-flex items-start gap-2 font-body text-palm-sand/70">
                <MapPin className="w-4 h-4 mt-1 shrink-0" />
                Serving the entire Emerald Coast
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-palm-green/20 text-center">
          <p className="font-body text-sm text-palm-sand/50">
            © <span suppressHydrationWarning>{new Date().getFullYear()}</span> Gulf Coast Palms. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

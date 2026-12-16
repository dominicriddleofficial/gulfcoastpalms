import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Menu, Phone } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { serviceGroups } from "@/data/services";
import { GCP_BUSINESS, TEL_HREF } from "@/lib/business-info";
import { cinematicHeaderLinks } from "@/data/cinematicHero";
import QuoteRequestButton from "@/components/cta/QuoteRequestButton";

const primary = cinematicHeaderLinks;

/** Same destinations as the shared Navbar's mobile menu (no new pages). */
const menuTop = [
  { label: "Home", to: "/" },
  { label: "Our work", to: "/jobs" },
  { label: "About", to: "/about" },
  { label: "Buy Palm Trees", to: "/palm-trees/buy" },
];
const menuMore = [
  { label: "View all services", to: "/services" },
  { label: "Maintenance Plans", to: "/palm-tree-maintenance-plans" },
  { label: "Service Areas", to: "/service-areas" },
  { label: "Palm Care Guides", to: "/learn" },
  { label: "Palm Tree Types", to: "/palm-trees/types" },
  { label: "More Palm Care Guides", to: "/palm-trees/guides" },
  { label: "Palm Tree Cost Guide", to: "/palm-tree-cost" },
  // Hurricane Prep Guide already appears in the service groups above.
  { label: "Emergency Service", to: "/emergency-palm-service" },
  { label: "Referral Program", to: "/referral" },
];

/** Compact header scoped to the cinematic homepage; the shared Navbar is untouched. */
const CinematicHeader = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 36);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <header className="cs-head" data-scrolled={scrolled}>
      <div className="cs-bar">
        <Link to="/" className="cs-brand">
          <img src="/canopy-mark.svg" width="47" height="47" alt="" />Gulf Coast Palms
        </Link>
        <nav aria-label="Main" className="cs-nav">
          {primary.map((l) => (
            <Link key={l.to} to={l.to} className="font-body text-sm text-palm-sand/80 hover:text-primary-foreground">{l.label}</Link>
          ))}
        </nav>
        <div className="cs-right">
          <a href={TEL_HREF} data-track-placement="header" aria-label={`Call ${GCP_BUSINESS.phoneDisplay}`}
            className="cs-phone">
            <Phone className="w-4 h-4" aria-hidden="true" /><span className="hidden sm:inline">{GCP_BUSINESS.phoneDisplay}</span>
          </a>
          <QuoteRequestButton source="header" className="cs-hquote">Free Quote</QuoteRequestButton>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg text-palm-sand" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </SheetTrigger>
            <SheetContent side="right" className="overflow-y-auto">
              <SheetTitle className="font-display">Menu</SheetTitle>
              <nav aria-label="Mobile" className="mt-4 space-y-5">
                <ul className="space-y-1 border-b pb-4">
                  {menuTop.map((l) => (
                    <li key={l.to}><Link to={l.to} onClick={() => setOpen(false)} className="block py-1.5 font-body text-base font-semibold">{l.label}</Link></li>
                  ))}
                </ul>
                {serviceGroups.map((g) => (
                  <div key={g.label}>
                    <p className="font-body text-xs uppercase tracking-wider text-muted-foreground mb-2">{g.label}</p>
                    <ul className="space-y-2">
                      {g.links.map((l) => (
                        <li key={l.to}><Link to={l.to} onClick={() => setOpen(false)} className="font-body text-sm">{l.label}</Link></li>
                      ))}
                    </ul>
                  </div>
                ))}
                <ul className="space-y-2 border-t pt-4">
                  {menuMore.map((l) => (
                    <li key={l.to}><Link to={l.to} onClick={() => setOpen(false)} className="font-body text-sm">{l.label}</Link></li>
                  ))}
                </ul>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};

export default CinematicHeader;

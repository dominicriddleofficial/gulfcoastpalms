import Layout from "@/components/Layout";
import SEOHead from "@/components/SEOHead";
import MarketingJourney from "@/components/MarketingJourney";
import QuoteRequestButton from "@/components/cta/QuoteRequestButton";
import { pricingContent } from "@/data/marketingJourney";
import { TEL_HREF, SMS_HREF, GCP_BUSINESS } from "@/lib/business-info";
const PalmTreeCost = () => <Layout>
  <SEOHead title="Palm Tree Cost & Local Quote Scope | Gulf Coast Palms" description={pricingContent.subheading} canonicalUrl="/palm-tree-cost" />
  <section className="section-padding bg-palm-dark"><div className="container mx-auto max-w-4xl">
    <h1 className="font-display text-4xl md:text-5xl font-bold text-primary-foreground mb-5">{pricingContent.h1}</h1>
    <p className="font-body text-lg text-palm-sand mb-6">{pricingContent.subheading}</p>
    <QuoteRequestButton source="pricing_top" />
  </div></section>
  <section className="section-padding bg-background"><div className="container mx-auto max-w-4xl"><MarketingJourney blocks={pricingContent.blocks} /></div></section>
  <section className="section-padding bg-secondary"><div className="container mx-auto max-w-4xl">
    <h2 className="font-display text-3xl font-bold text-foreground mb-5">Get a free local estimate</h2>
    <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
      <QuoteRequestButton source="pricing_bottom" />
      <a href={SMS_HREF} data-track-placement="pricing_bottom" className="text-primary font-body underline py-3">Text ground-level photos</a>
      <a href={TEL_HREF} data-track-placement="pricing_bottom" className="text-primary font-body underline py-3">Call {GCP_BUSINESS.phoneDisplay}</a>
    </div>
  </div></section>
</Layout>;
export default PalmTreeCost;

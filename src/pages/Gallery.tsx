import Layout from "@/components/Layout";
import SEOHead from "@/components/SEOHead";
import MarketingJourney from "@/components/MarketingJourney";
import QuoteRequestButton from "@/components/cta/QuoteRequestButton";
import { galleryContent } from "@/data/marketingJourney";
import { workPhotos } from "@/data/workGallery";
import { TEL_HREF, SMS_HREF, GCP_BUSINESS } from "@/lib/business-info";
const GalleryPage = () => <Layout>
  <SEOHead title="Palm Work Photo Gallery | Gulf Coast Palms" description={galleryContent.subheading} canonicalUrl="/gallery" />
  <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"CollectionPage",name:galleryContent.h1,description:galleryContent.subheading,url:`${GCP_BUSINESS.url}/gallery`})}</script>
  <section className="section-padding bg-palm-dark"><div className="container mx-auto">
    <h1 className="font-display text-4xl md:text-5xl font-bold text-primary-foreground mb-5">{galleryContent.h1}</h1>
    <p className="font-body text-lg text-palm-sand max-w-3xl mb-6">{galleryContent.subheading}</p>
    <QuoteRequestButton source="gallery_top" />
  </div></section>
  <section className="section-padding bg-background"><div className="container mx-auto">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">{workPhotos.map((photo,i) => <figure key={photo.src}>
      <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} loading={i === 0 ? "eager" : "lazy"} decoding="async" className="w-full aspect-[3/4] object-contain bg-secondary rounded-lg" />
      <figcaption className="font-body text-foreground mt-3">{photo.alt}</figcaption>
    </figure>)}</div>
    <MarketingJourney blocks={galleryContent.blocks} />
    <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center mt-8">
      <QuoteRequestButton source="gallery_bottom" />
      <a href={SMS_HREF} data-track-placement="gallery_bottom" className="text-primary font-body underline py-3">Text photos for an estimate</a>
      <a href={TEL_HREF} data-track-placement="gallery_bottom" className="text-primary font-body underline py-3">Call {GCP_BUSINESS.phoneDisplay}</a>
    </div>
  </div></section>
</Layout>;
export default GalleryPage;

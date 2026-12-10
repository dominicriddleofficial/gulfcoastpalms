// Use the same responsive photograph for the city hero and its content images.
import job1Webp from "@img/gallery/job-1.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job1Avif from "@img/gallery/job-1.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job2Webp from "@img/gallery/job-2.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job2Avif from "@img/gallery/job-2.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job3Webp from "@img/gallery/job-3.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job3Avif from "@img/gallery/job-3.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job4Webp from "@img/gallery/job-4.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job4Avif from "@img/gallery/job-4.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job5Webp from "@img/gallery/job-5.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job5Avif from "@img/gallery/job-5.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job6Webp from "@img/gallery/job-6.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job6Avif from "@img/gallery/job-6.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job7Webp from "@img/gallery/job-7.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job7Avif from "@img/gallery/job-7.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job8Webp from "@img/gallery/job-8.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job8Avif from "@img/gallery/job-8.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job9Webp from "@img/gallery/job-9.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job9Avif from "@img/gallery/job-9.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job10Webp from "@img/gallery/job-10.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job10Avif from "@img/gallery/job-10.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";
import job11Webp from "@img/gallery/job-11.jpeg?format=webp&quality=57&w=480;768;1200&as=srcset";
import job11Avif from "@img/gallery/job-11.jpeg?format=avif&quality=38&w=480;768;1200&as=srcset";

function photo(srcSet: string, avifSrcSet: string) {
  return { srcSet, avifSrcSet, src: srcSet.split(",").pop()?.trim().split(/\s+/)[0] ?? "" };
}

const job1 = photo(job1Webp, job1Avif);
const job2 = photo(job2Webp, job2Avif);
const job3 = photo(job3Webp, job3Avif);
const job4 = photo(job4Webp, job4Avif);
const job5 = photo(job5Webp, job5Avif);
const job6 = photo(job6Webp, job6Avif);
const job7 = photo(job7Webp, job7Avif);
const job8 = photo(job8Webp, job8Avif);
const job9 = photo(job9Webp, job9Avif);
const job10 = photo(job10Webp, job10Avif);
const job11 = photo(job11Webp, job11Avif);

export interface LocationData {
  slug: string;
  city: string;
  state: string;
  h1: string;
  subheading: string;
  introParagraphs: string[];
  highlight?: string;
  services: string[];
  whyChooseTitle: string;
  whyChoosePoints: string[];
  whyChooseClosing: string;
  ctaHeading: string;
  ctaText: string;
  images: { src: string; srcSet: string; avifSrcSet: string; alt: string }[];
  metaTitle: string;
  metaDescription: string;
  nearbyLinks: string[]; // slugs of nearby cities
  /** Optional best-in-market upgrades. When present, LocationPage renders extra sections. */
  faqs?: { q: string; a: string }[];
  pricingTiers?: { name: string; price: string; bestFor: string }[];
  pricingNote?: string;
  // Publish only after the exact quotation has a verifiable source.
  testimonial?: { quote: string; author: string; rating?: number; sourceUrl?: string };
  /** Centroid coordinates for the city, used in LocalBusiness JSON-LD. */
  geo?: { latitude: number; longitude: number };
  /** Specific neighborhoods/sub-areas served, used in JSON-LD areaServed. */
  neighborhoods?: string[];
  /** Optional CTA banner overrides for a stronger conversion message. */
  ctaSubtext?: string;
  ctaPrimaryLabel?: string;
  ctaSecondaryLabel?: string;
}

export const locations: LocationData[] = [
  {
    slug: "palm-tree-trimming-pensacola-fl",
    city: "Pensacola",
    state: "FL",
    h1: "Palm Tree Trimming in Pensacola, FL",
    subheading: "Professional Palm Care, Diamond Cutting & Safe Removals for Homes, HOAs & Commercial Properties",
    introParagraphs: [
      "Gulf Coast Palms provides expert palm tree trimming and professional palm care throughout Pensacola, FL. From historic neighborhoods and waterfront estates to commercial properties and condominium communities, our team delivers clean cuts, healthy crowns, and long-term palm protection designed for Florida's coastal climate.",
      "We specialize in proper trimming techniques that protect palm health and storm resistance — because overcutting and improper pruning can permanently damage your trees. Whether you own a single palm at your downtown Pensacola home or manage a large HOA community with mature palms lining every street, our crew has the expertise and equipment to handle it right.",
      "Pensacola's unique coastal environment — from the historic districts near Palafox Street to the waterfront properties along Pensacola Bay and Perdido Bay — demands a specialized approach to palm maintenance. Salt spray, humidity, and seasonal storms all affect how palms should be trimmed and maintained. Our team understands these local conditions and adjusts our techniques accordingly.",
      "We've built a strong reputation across Escambia County by consistently delivering clean, professional results that enhance property values and protect palm health for years to come. Many of our Pensacola clients started working with us after experiencing damage from inexperienced crews who overcut or improperly pruned their palms.",
    ],
    services: [
      "Palm tree trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Palm installations",
      "Safe palm removals",
      "Large-scale property maintenance (100+ palms)",
    ],
    whyChooseTitle: "Why Pensacola Homeowners & Property Managers Choose Us",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with large properties and HOA communities",
      "Licensed & insured",
      "5-star rated across the Emerald Coast",
      "Locally owned & operated",
    ],
    whyChooseClosing: "We frequently correct damage caused by improper trimming from other companies, ensuring stronger crowns and healthier palms built to withstand coastal winds and storms. Whether you have a few palms at your home or manage a property with dozens or hundreds, we have the equipment and experience to handle it safely and efficiently.",
    ctaHeading: "Need professional palm tree trimming in Pensacola?",
    ctaText: "Call or text today for a free quote.",
    images: [
      { ...job1, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job5, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job8, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Pensacola FL | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming in Pensacola, FL. Diamond cutting, trunk skinning, installations & removals. 5.0★ · 100+ reviews · Free estimates. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-gulf-breeze-fl", "palm-tree-trimming-perdido-key-fl", "palm-tree-trimming-navarre-fl"],
    geo: { latitude: 30.4213, longitude: -87.2169 },
    neighborhoods: [
      "Pensacola",
      "East Hill",
      "North Hill",
      "Downtown Pensacola",
      "Cordova Park",
      "Scenic Heights",
      "Bayou Texar",
      "Perdido Key",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "East Hill, Cordova Park, and Scenic Heights homes with 1–6 palms. Routine pruning, dead frond removal, clean residential look.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Historic district estates and bayfront properties wanting the signature cross-hatch finish on Canary Island Date Palms.",
      },
      {
        name: "HOA & Commercial Maintenance",
        price: "Custom pricing",
        bestFor: "Downtown businesses, condo associations, and large neighborhoods. Scheduled service with multi-palm discounts and single-invoice billing.",
      },
    ],
    pricingNote:
      "Actual pricing depends on palm height, species, density/overgrowth, and property access. Request a free on-site estimate for accurate Pensacola pricing.",
    testimonial: {
      quote:
        "We had three other companies butcher our palms over the years. Gulf Coast Palms is the first crew that actually knew what they were doing — clean cuts, no overcutting, and they hauled everything away. Finally found our forever palm guys.",
      author: "Michael R., East Hill homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Pensacola's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Pensacola?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "When is the best time to trim palms in Pensacola?",
        a: "We recommend trimming Pensacola palms between April and early June — well before Atlantic hurricane season ramps up. A pre-season cleanup removes loose, dead fronds that become projectiles in high winds and gives the canopy time to stabilize before storms arrive.",
      },
      {
        q: "Do you service historic district properties in Pensacola?",
        a: "Yes — we regularly maintain palms in North Hill, East Hill, and Downtown Pensacola's historic districts. We're careful around mature landscaping, brick walkways, wrought iron fencing, and tight side yards. We carry full insurance for working on historic and high-value properties.",
      },
      {
        q: "What palms grow best in Pensacola's climate?",
        a: "Pensacola's coastal climate supports Sabal Palms (the Florida state tree), Canary Island Date Palms, Mediterranean Fan Palms, Pindo Palms, and Washingtonia Palms. Coconut Palms are too cold-sensitive for this latitude and rarely thrive long-term. We're happy to advise on the right species for your yard.",
      },
      {
        q: "Can you remove a tall palm safely from a tight Pensacola yard?",
        a: "Yes — many Pensacola lots, especially in the historic districts, have tight access and overhead power lines. We use sectional rigging to lower palms in pieces rather than felling them whole, protecting your home, fences, and neighbors' property. Free quotes always include access notes and a clear plan.",
      },
      {
        q: "Do you handle storm-damaged palms after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you get to my Pensacola property?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer maintenance plans for Pensacola HOAs?",
        a: "Yes — quarterly, biannual, and annual plans are available for Pensacola HOAs, condo associations, and commercial properties. Plans include scheduled trimming, health inspections, fertilization, and priority storm response. Plan customers also receive 10% off non-included services.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-gulf-breeze-fl",
    city: "Gulf Breeze",
    state: "FL",
    h1: "Palm Tree Trimming in Gulf Breeze, FL",
    subheading: "Resort-Quality Palm Care for Waterfront Homes, HOAs & Coastal Estates",
    introParagraphs: [
      "From waterfront homes along the Sound to high-end residential communities, Gulf Coast Palms delivers resort-quality palm care in Gulf Breeze, FL. We understand the expectations of Gulf Breeze homeowners — clean work, attention to detail, and proper trimming that enhances curb appeal while protecting long-term tree health.",
      "Our team maintains properties featuring dozens to hundreds of palms and understands how to keep them uniform, healthy, and storm-ready. Gulf Breeze is known for its beautiful waterfront properties along Santa Rosa Sound and Pensacola Bay, and our palm care services help maintain that signature coastal aesthetic.",
      "Many Gulf Breeze homeowners invest significantly in their landscaping, and palms are often the centerpiece of that investment. That's why proper trimming technique matters — not just for appearance, but for the long-term structural health of each tree. Overcutting weakens palms and makes them more vulnerable to storm damage.",
      "We work with individual homeowners, HOA boards, and property management companies throughout Gulf Breeze to develop maintenance schedules that keep palms looking their best year-round while protecting them from Florida's unpredictable weather.",
    ],
    services: [
      "Professional palm trimming",
      "Precision diamond cutting",
      "Trunk skinning",
      "Palm installation & replacements",
      "Safe removals",
      "Large HOA & waterfront estate maintenance",
    ],
    whyChooseTitle: "Why Gulf Breeze Trusts Us",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Trusted by property managers & HOAs",
      "Licensed & insured professionals",
      "5-star rated locally",
      "Specialists in diamond cutting & coastal care",
    ],
    whyChooseClosing: "We don't just trim palms — we specialize in them. Improper cutting can weaken a palm permanently. Our trimming approach prioritizes structural integrity and long-term growth, delivering clean results that Gulf Breeze homeowners expect.",
    ctaHeading: "Schedule your free Gulf Breeze palm evaluation today.",
    ctaText: "Call or text for a free quote.",
    images: [
      { ...job2, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job6, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job9, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Gulf Breeze FL | Gulf Coast Palms",
    metaDescription: "Expert palm tree trimming in Gulf Breeze, FL. Resort-quality diamond cutting, trunk skinning & coastal palm care. 5.0★ · 100+ reviews. Call (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-pensacola-fl", "palm-tree-trimming-navarre-fl", "palm-tree-trimming-fort-walton-beach-fl"],
    geo: { latitude: 30.3574, longitude: -87.1639 },
    neighborhoods: [
      "Gulf Breeze",
      "Gulf Breeze Proper",
      "Tiger Point",
      "Villa Venyce",
      "Oriole Beach",
      "Pensacola Beach",
      "Santa Rosa Sound",
      "Pensacola Bay",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Gulf Breeze Proper and Tiger Point homes with 1–6 palms. Routine maintenance and clean residential look.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Sound-front and bay-front estates wanting a polished resort-style finish on Canary Island Date Palms and similar species.",
      },
      {
        name: "HOA & Coastal Estate Maintenance",
        price: "Custom pricing",
        bestFor: "HOAs and large waterfront properties with 20+ palms. Scheduled service, multi-palm discounts, and consolidated billing.",
      },
    ],
    pricingNote:
      "Pricing depends on palm height, species, density, and access — sound-front and bay-front lots often require sectional rigging. Free on-site quotes available.",
    testimonial: {
      quote:
        "Our HOA on the Sound has nearly 80 palms and Gulf Coast Palms keeps every one of them looking sharp. Reliable scheduling, professional crew, and the diamond cuts are flawless. Best palm company in Gulf Breeze.",
      author: "Jennifer K., Gulf Breeze HOA board member",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Gulf Breeze's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Gulf Breeze?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you work with Gulf Breeze HOAs and condo associations?",
        a: "Yes — Gulf Breeze HOAs and condo communities along Santa Rosa Sound and Pensacola Bay are a core part of our client base. We handle scheduled trimming, single-invoice billing, board reporting, and consistent service quality across every palm in the community.",
      },
      {
        q: "When should I schedule palm trimming in Gulf Breeze before hurricane season?",
        a: "April through early June is the ideal window. Removing storm-vulnerable dead fronds before June 1 reduces wind-projectile risk and gives palms time to stabilize. Same-day storm-prep visits are available when a named storm enters the Gulf.",
      },
      {
        q: "Do waterfront palms in Gulf Breeze need different care?",
        a: "Yes — sound-front and bay-front palms face heavier salt spray and stronger winds than inland palms. We avoid overcutting (which weakens storm resistance), thin the canopy properly, and recommend salt-tolerant species like Sabal, Canary Island Date, and Pindo Palms for the most exposed lots.",
      },
      {
        q: "Can you diamond-cut Canary Island Date Palms in Gulf Breeze?",
        a: "Yes — diamond cutting is one of our specialties and a popular choice for Gulf Breeze waterfront homes. The signature cross-hatch finish gives Canary Island Date Palms a polished, resort-quality look that matches the high standards of the Sound and bay-front communities.",
      },
      {
        q: "Do you handle storm cleanup in Gulf Breeze after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How fast can you get to my Gulf Breeze property?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer maintenance plans for Gulf Breeze homeowners?",
        a: "Yes — quarterly, biannual, and annual maintenance plans are available for individual Gulf Breeze homeowners, HOAs, and waterfront estates. Plans include scheduled trimming, health checks, fertilization, and priority storm response, plus 10% off non-included services.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-navarre-fl",
    city: "Navarre",
    state: "FL",
    h1: "Palm Tree Trimming in Navarre, FL",
    subheading: "The Emerald Coast's Leading Palm Tree Specialists — Serving Beachfront Homes, HOAs & Large Coastal Properties",
    introParagraphs: [
      "Gulf Coast Palms is a leading provider of palm tree trimming in Navarre, FL, serving beachfront homes, residential neighborhoods, and large coastal properties. With extensive experience maintaining properties featuring 100+ palms, we understand the precision required to protect palm health while maintaining a clean, uniform appearance.",
      "Navarre's coastal winds and storms demand proper trimming techniques — not overcutting. Our team uses industry-best practices to ensure each cut promotes healthy regrowth and strengthens the palm's natural storm resistance. From the beachside communities along Navarre Beach to the established neighborhoods near the Intracoastal Waterway, we deliver consistent, professional results.",
      "Many of our clients in Navarre rely on us for routine seasonal trimming to maintain curb appeal and storm preparedness year-round. We've maintained some of the largest palm properties in the Navarre area, including waterfront estates, resort-style communities, and commercial properties along Highway 98.",
      "Navarre is one of our strongest service areas, and our deep familiarity with the local landscape and community makes us the go-to palm specialists for homeowners and property managers alike. We take pride in the relationships we've built with Navarre residents who trust us to keep their palms healthy and beautiful season after season.",
    ],
    highlight: "Many of our clients in Navarre rely on us for routine seasonal trimming to maintain curb appeal and storm preparedness year-round.",
    services: [
      "Expert palm tree trimming & shaping",
      "Diamond cutting specialists",
      "Trunk skinning & thinning",
      "New palm installations",
      "Safe palm tree removals",
      "Large-scale property programs (100+ palms)",
    ],
    whyChooseTitle: "Why Choose Us in Navarre",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with large-scale properties",
      "Diamond cutting specialists",
      "Locally owned & operated",
      "Fully licensed & insured",
    ],
    whyChooseClosing: "We often repair long-term damage caused by aggressive trimming from inexperienced crews. Our approach protects your investment and ensures palms that look beautiful and stand strong through every Florida storm season.",
    ctaHeading: "Need professional palm trimming in Navarre?",
    ctaText: "Call or text today for a free quote.",
    images: [
      { ...job11, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job3, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job7, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Navarre FL | Gulf Coast Palms",
    metaDescription: "Leading palm tree trimming in Navarre, FL. Diamond cutting, trunk skinning & large-scale palm care. 5.0★ · 100+ reviews · Free estimates. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-gulf-breeze-fl", "palm-tree-trimming-fort-walton-beach-fl", "palm-tree-trimming-destin-fl"],
    geo: { latitude: 30.4019, longitude: -86.8620 },
    neighborhoods: [
      "Navarre",
      "Navarre Beach",
      "Holley by the Sea",
      "East Bay",
      "Biscayne Pointe",
      "Williams Creek",
      "Hidden Creek",
      "Whispering Pines",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Holley by the Sea and East Bay homes with 1–6 palms. Routine maintenance, dead frond removal, and a clean residential look.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Beachfront homes on Navarre Beach and waterfront estates wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "Large-Property & HOA Maintenance",
        price: "Custom pricing",
        bestFor: "Properties with 100+ palms, HOAs, and rental portfolios. Scheduled service, multi-palm discounts, single-invoice billing.",
      },
    ],
    pricingNote:
      "Pricing varies by palm height, species, density, and access — beachfront and large-scale properties often qualify for volume discounts. Free on-site quotes.",
    testimonial: {
      quote:
        "We have over 100 palms across our property in Holley by the Sea and Gulf Coast Palms is the only crew we've ever used that gets the look right and shows up on time, every time. The crowns are healthier than they've been in a decade.",
      author: "David L., Navarre large-property owner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Navarre's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Navarre?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you handle large properties with 100+ palms in Navarre?",
        a: "Yes — large-scale palm maintenance is a Navarre specialty for us. We've serviced properties with hundreds of palms in Holley by the Sea and waterfront estates along East Bay. We bring multi-crew teams and the right equipment to complete large jobs efficiently.",
      },
      {
        q: "When should Navarre palms be trimmed before hurricane season?",
        a: "April through early June is the ideal window. A pre-season trim removes the loose, dead fronds that become projectiles in tropical storms — critical for Navarre Beach and East Bay properties exposed to direct Gulf winds.",
      },
      {
        q: "Do you service Navarre Beach vacation rentals?",
        a: "Yes — vacation rentals on Navarre Beach are a regular part of our route. We schedule around guest check-ins and check-outs, maintain consistent appearance for listing photos, and offer single-invoice billing for property managers.",
      },
      {
        q: "What palms grow best in Navarre's coastal climate?",
        a: "Navarre's salt-air conditions favor Sabal Palms, Canary Island Date Palms, Mediterranean Fan Palms, and Pindo Palms. Coconut Palms struggle with occasional cold snaps and rarely thrive long-term. We can recommend the right species for your specific lot.",
      },
      {
        q: "Can you diamond-cut palms in Navarre?",
        a: "Yes — diamond cutting is a signature service of ours and a popular request for Navarre's beachfront and waterfront properties. The cross-hatch pattern on Canary Island Date Palms gives properties a polished, resort-quality finish.",
      },
      {
        q: "Do you handle storm-damaged palm removal in Navarre?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule a Navarre palm job?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-fort-walton-beach-fl",
    city: "Fort Walton Beach",
    state: "FL",
    h1: "Palm Tree Trimming in Fort Walton Beach, FL",
    subheading: "Professional Palm Care for Waterfront Estates, Condos & Commercial Properties",
    introParagraphs: [
      "Gulf Coast Palms provides professional palm tree trimming and coastal palm care throughout Fort Walton Beach, FL. From waterfront estates and condominium complexes to commercial properties and shopping centers, we maintain palms with precision and safety.",
      "Proper trimming is critical in Fort Walton's coastal climate, where storm exposure can weaken poorly cut trees. Our team uses proven techniques that strengthen each palm's natural structure while delivering the clean, manicured look that Fort Walton Beach property owners expect.",
      "Fort Walton Beach sits at the heart of the Emerald Coast, and its mix of residential communities, vacation rentals, and commercial properties creates a diverse range of palm care needs. Whether you're a homeowner on Okaloosa Island, a condo association along the harbor, or a business owner on Miracle Strip Parkway, our crew delivers consistent, high-quality results.",
      "We understand that Fort Walton Beach properties face unique challenges — from salt air exposure to high winds during storm season. Our trimming methods account for these factors, promoting stronger root systems and healthier crowns that can withstand whatever the Gulf throws at them.",
    ],
    services: [
      "Palm tree trimming & crown shaping",
      "Diamond cutting",
      "Trunk skinning",
      "Palm tree installations",
      "Safe removals & stump cleanup",
      "Condo & commercial property maintenance",
    ],
    whyChooseTitle: "Why Fort Walton Beach Property Owners Trust Us",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Trusted by condo associations & commercial properties",
      "Licensed & insured professionals",
      "5-star rated across the Emerald Coast",
      "Experienced with waterfront & high-wind properties",
    ],
    whyChooseClosing: "From Okaloosa Island condominiums to residential neighborhoods along the Choctawhatchee Bay, we deliver professional palm care that protects property values and palm health. Our team regularly maintains large-scale properties and understands the unique demands of Fort Walton's coastal environment.",
    ctaHeading: "Need palm tree trimming in Fort Walton Beach?",
    ctaText: "Call or text today for a free estimate.",
    images: [
      { ...job6, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job4, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job10, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Fort Walton Beach FL | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming in Fort Walton Beach, FL. Diamond cutting, trunk skinning & condo palm care. 5.0★ · 100+ reviews. Call (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-navarre-fl", "palm-tree-trimming-destin-fl", "palm-tree-trimming-gulf-breeze-fl"],
    geo: { latitude: 30.4058, longitude: -86.6187 },
    neighborhoods: [
      "Fort Walton Beach",
      "Okaloosa Island",
      "Cinco Bayou",
      "Ocean City",
      "Wright",
      "Shalimar",
      "Choctawhatchee Bay",
      "Mary Esther",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Wright, Cinco Bayou, and Ocean City homes with 1–6 palms. Routine pruning and a clean residential appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Bay-front estates and Okaloosa Island properties wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "Condo & Commercial Maintenance",
        price: "Custom pricing",
        bestFor: "Okaloosa Island condo associations, commercial properties on Miracle Strip Parkway, and HOAs. Scheduled service with single-invoice billing.",
      },
    ],
    pricingNote:
      "Pricing varies by palm height, species, density, and access — high-rise condo work and bay-front lots may require additional rigging. Free on-site quotes.",
    testimonial: {
      quote:
        "Our condo board on Okaloosa Island had been frustrated with our previous palm company for years. Gulf Coast Palms came in, did a walk-through, gave us a clear quote, and the result was a noticeable upgrade. Owners actually commented on how good the palms look.",
      author: "Patricia W., Okaloosa Island condo board member",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Fort Walton Beach's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Fort Walton Beach?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you service Okaloosa Island condo associations?",
        a: "Yes — Okaloosa Island condos are a regular part of our route. We coordinate around guest schedules, deliver consistent quality across high-rise property landscapes, and provide single-invoice billing and board reporting.",
      },
      {
        q: "When should Fort Walton Beach palms be trimmed before storms?",
        a: "We recommend trimming Fort Walton Beach palms between April and early June, ahead of hurricane season. A pre-season cleanup removes loose, dead fronds that become wind projectiles — critical for Okaloosa Island and bay-front properties.",
      },
      {
        q: "What palm species thrive in Fort Walton Beach?",
        a: "Sabal Palms, Canary Island Date Palms, Mediterranean Fan Palms, Pindo Palms, and Washingtonia Palms all do well in Fort Walton Beach's coastal climate. Coconut Palms typically struggle through cold snaps and aren't recommended for long-term planting.",
      },
      {
        q: "Can you diamond-cut palms at Fort Walton Beach properties?",
        a: "Yes — diamond cutting is one of our most-requested services for bay-front estates and high-end Okaloosa Island properties. The signature cross-hatch finish on Canary Island Date Palms creates a polished, resort-quality appearance.",
      },
      {
        q: "Do you handle storm and hurricane palm cleanup in Fort Walton Beach?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule palm service in Fort Walton Beach?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer recurring maintenance plans for Fort Walton Beach properties?",
        a: "Yes — quarterly, biannual, and annual maintenance plans are available for homeowners, HOAs, condo associations, and commercial properties. Plans include scheduled trimming, health inspections, fertilization, and priority storm response.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-destin-fl",
    city: "Destin",
    state: "FL",
    h1: "Palm Tree Trimming in Destin, FL",
    subheading: "Premium Palm Care for Luxury Homes, Vacation Rentals, HOAs & High-End Commercial Landscapes",
    introParagraphs: [
      "Destin properties demand exceptional curb appeal. Gulf Coast Palms delivers resort-quality palm care for homes, vacation properties, HOAs, and commercial landscapes throughout Destin, FL. We maintain high-end coastal properties and understand the importance of clean diamond cuts, uniform crowns, and storm-ready palms.",
      "From the luxury homes along Crystal Beach to the high-visibility vacation rental properties on Holiday Isle, Destin's palm care needs go beyond basic trimming. Property owners here expect perfection — and that's exactly what we deliver. Our diamond cutting technique creates a signature polished look that sets properties apart.",
      "Destin's thriving vacation rental market means that curb appeal directly impacts bookings and property value. We work with vacation rental owners and property management companies to maintain palms on a regular schedule, ensuring properties always look their best for guests and potential buyers.",
      "Whether you manage a luxury beachfront estate on Scenic Highway 98, a condo community near Henderson Beach State Park, or a commercial property along the Destin harbor, our team brings the expertise and professionalism that premium Destin properties require. We treat every property like a five-star resort.",
    ],
    services: [
      "Premium palm trimming & shaping",
      "Signature diamond cutting",
      "Trunk skinning & detailing",
      "Palm installations for new landscapes",
      "Safe removals with full cleanup",
      "Luxury property & vacation rental maintenance",
    ],
    whyChooseTitle: "Why Destin Properties Choose Gulf Coast Palms",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Trusted by luxury homeowners & vacation rental managers",
      "Diamond cutting specialists",
      "Licensed & insured",
      "5-star rated — matching Destin's standards",
    ],
    whyChooseClosing: "Destin's reputation as a premier coastal destination means your property's appearance matters. We help protect that reputation with palm care that meets the highest standards — clean cuts, healthy trees, and results that impress guests, buyers, and neighbors alike.",
    ctaHeading: "Request a free Destin palm care quote today.",
    ctaText: "Call or text for premium palm services.",
    images: [
      { ...job11, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job2, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job1, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Destin FL | Diamond Cutting | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming in Destin, FL. Diamond cutting specialists for luxury homes, HOAs & vacation rentals. 5.0★ · 100+ reviews · Free estimates. (850) 910-1290.",
    nearbyLinks: [
      "palm-tree-trimming-fort-walton-beach-fl",
      "palm-tree-trimming-30a-fl",
      "palm-tree-trimming-navarre-fl",
      "palm-tree-trimming-santa-rosa-beach-fl",
      "palm-tree-trimming-niceville-fl",
      "palm-tree-trimming-mary-esther-fl",
    ],
    geo: { latitude: 30.3935, longitude: -86.4958 },
    neighborhoods: [
      "Destin",
      "Scenic Highway 98",
      "Crystal Beach",
      "Holiday Isle",
      "Sandestin",
      "Miramar Beach",
      "Kelly Plantation",
      "Regatta Bay",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Single-family homes with 1–5 palms. Routine maintenance, dead frond removal, and a clean, manicured appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Luxury properties wanting a resort-quality aesthetic. Signature cross-hatch pattern on Canary Island Date Palms and similar species.",
      },
      {
        name: "HOA & Commercial Maintenance",
        price: "Custom pricing",
        bestFor: "Communities, vacation rental portfolios, and waterfront estates. Scheduled service, multi-palm discounts, and single-invoice billing.",
      },
    ],
    pricingNote:
      "Actual pricing depends on palm height, species, density/overgrowth, and property access. Request a free on-site estimate for accurate pricing tailored to your property.",
    testimonial: {
      quote:
        "Gulf Coast Palms transformed our Scenic Highway home. The diamond cut on our Canary Island palms looks exactly like the resort properties down the road. Worth every penny.",
      author: "Sarah M., Destin waterfront homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Destin's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Destin?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "When should Destin palms be trimmed before hurricane season?",
        a: "We recommend scheduling Destin palm maintenance between April and early June — before the June 1 start of Atlantic hurricane season. This gives palms time to stabilize fronds and removes storm-vulnerable dead material. Same-day emergency pruning is also available if a named storm is approaching.",
      },
      {
        q: "Do you service vacation rentals and HOAs in Destin?",
        a: "Yes — vacation rentals and HOAs make up a large portion of our Destin client base. We work around guest check-ins and check-outs, maintain consistent standards across multi-property portfolios, and provide single-invoice billing for property management companies. Ask us about HOA maintenance plan pricing.",
      },
      {
        q: "What palm species thrive in Destin's coastal climate?",
        a: "The palms that do best in Destin's salt-air environment are Sabal Palms (Florida's state tree), Canary Island Date Palms, Mediterranean Fan Palms, and Pindo Palms. Coconut Palms survive but struggle during occasional cold snaps. We can recommend species appropriate for your property's sun exposure, soil, and proximity to the Gulf.",
      },
      {
        q: "Can you diamond-cut Canary Island Date Palms in Destin?",
        a: "Yes — diamond cutting on Canary Island Date Palms is one of our most-requested Destin services. The signature cross-hatch pattern is popular at beachfront estates along Scenic Highway 98 and in Crystal Beach. We specialize in this technique, and it's what many luxury homeowners specifically hire us for.",
      },
      {
        q: "Do you remove storm-damaged palms in Destin after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How far in advance do I need to book palm service in Destin?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer recurring maintenance plans for Destin properties?",
        a: "Yes — we offer quarterly, biannual, and annual palm maintenance plans for Destin homeowners, HOAs, and vacation rental managers. Plans include scheduled trimming, health inspections, fertilization, and priority storm response. Plan customers also receive 10% off non-included services.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-30a-fl",
    city: "30A",
    state: "FL",
    h1: "Palm Tree Trimming Along 30A, Florida",
    subheading: "Boutique Palm Care for 30A's Distinctive Coastal Communities — From Rosemary Beach to WaterColor",
    introParagraphs: [
      "The communities along Scenic Highway 30A are known for distinctive architecture, curated landscapes, and an unmatched coastal lifestyle. Gulf Coast Palms provides premium palm tree trimming and professional palm care for homes, vacation rentals, and commercial properties throughout the 30A corridor.",
      "From Rosemary Beach and Alys Beach to WaterColor, Seaside, and Grayton Beach, each 30A community has its own design standards and aesthetic expectations. Our team understands these nuances and delivers palm care that complements the unique character of each neighborhood — whether that means pristine diamond cuts for a modern Alys Beach home or natural shaping for a laid-back Grayton Beach cottage.",
      "30A's vacation rental market is one of the most competitive in Florida, and first impressions start at the curb. Well-maintained palms signal quality and attention to detail that guests notice immediately. We partner with 30A property managers and homeowners to keep palms looking their best year-round.",
      "The 30A corridor's proximity to the Gulf means palms face constant salt exposure, high humidity, and storm winds. Our trimming techniques account for these coastal conditions, promoting stronger crowns and healthier root systems that keep palms thriving for years to come.",
    ],
    services: [
      "Boutique palm trimming & shaping",
      "Precision diamond cutting",
      "Trunk skinning",
      "Palm installations & landscape enhancement",
      "Safe removals",
      "Vacation rental & community maintenance programs",
    ],
    whyChooseTitle: "Why 30A Communities Trust Gulf Coast Palms",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with 30A's distinctive communities",
      "Diamond cutting specialists",
      "Licensed & insured",
      "Locally owned & operated",
    ],
    whyChooseClosing: "30A properties deserve palm care that matches their surroundings — polished, intentional, and built to last. We deliver that standard with every job, whether it's a single palm at a beach cottage or a full property maintenance program for a luxury development.",
    ctaHeading: "Need palm care along 30A?",
    ctaText: "Call or text for a free quote on any 30A property.",
    images: [
      { ...job3, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job9, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job5, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming 30A Florida | Gulf Coast Palms",
    metaDescription: "Premium palm tree trimming along 30A, FL. Serving Rosemary Beach, Alys Beach, WaterColor & Seaside. Diamond cutting & professional palm care. Call (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-destin-fl", "palm-tree-trimming-fort-walton-beach-fl", "palm-tree-trimming-navarre-fl"],
    geo: { latitude: 30.3290, longitude: -86.1647 },
    neighborhoods: [
      "Scenic Highway 30A",
      "Rosemary Beach",
      "Alys Beach",
      "Seaside",
      "WaterColor",
      "WaterSound",
      "Grayton Beach",
      "Seacrest Beach",
    ],
    pricingTiers: [
      {
        name: "Boutique Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Cottages and smaller residences in Grayton, Seaside, and Seacrest Beach with 1–6 palms. Natural shaping and clean appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Architecturally distinctive homes in Alys Beach, Rosemary Beach, and WaterSound wanting precise, resort-grade Canary Island Date Palm finishes.",
      },
      {
        name: "30A Community & Rental Programs",
        price: "Custom pricing",
        bestFor: "Vacation rental portfolios, HOAs, and luxury developments. Scheduled service designed to keep properties guest-ready year-round.",
      },
    ],
    pricingNote:
      "30A pricing reflects the precision and finish quality these communities expect. Free on-site quotes — request one for any 30A property.",
    testimonial: {
      quote:
        "We manage a portfolio of WaterColor and Seaside rentals and Gulf Coast Palms keeps every property looking listing-photo ready. They understand 30A's design standards and never miss a scheduled visit. Highest recommendation.",
      author: "Rachel T., 30A vacation rental manager",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from 30A's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost along 30A?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you work with 30A vacation rental property managers?",
        a: "Yes — vacation rentals are a large portion of our 30A work. We schedule around guest turnovers, maintain consistent appearance for listing photos, deliver multi-property single-invoice billing, and coordinate with on-site teams.",
      },
      {
        q: "Can you match the design standards of Alys Beach and Rosemary Beach?",
        a: "Yes — Alys Beach, Rosemary Beach, and similar communities have exacting design standards. Our diamond cutting and precision pruning techniques deliver the polished, intentional look these neighborhoods are known for, while complying with HOA architectural guidelines.",
      },
      {
        q: "When should 30A palms be trimmed before hurricane season?",
        a: "April through early June is the ideal window — well before the June 1 start of Atlantic hurricane season. A pre-season trim removes wind-projectile fronds and is especially critical for Gulf-front 30A properties.",
      },
      {
        q: "What palm species do best along 30A?",
        a: "30A's coastal sun and salt favor Sabal Palms, Canary Island Date Palms, Mediterranean Fan Palms, and Pindo Palms. Coconut Palms struggle here long-term. We can recommend species that match your community's design standards and your property's exposure.",
      },
      {
        q: "Do you handle storm cleanup along 30A after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule a 30A palm job?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer ongoing programs for 30A communities?",
        a: "Yes — quarterly, biannual, and annual maintenance programs are available for 30A HOAs, vacation rental portfolios, and luxury homeowners. Programs include scheduled trimming, health inspections, fertilization, priority storm response, and 10% off non-included services.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-perdido-key-fl",
    city: "Perdido Key",
    state: "FL",
    h1: "Palm Tree Trimming in Perdido Key, FL",
    subheading: "Professional Palm Care for Perdido Key's Beachfront Condos, Waterfront Homes & Coastal Estates",
    introParagraphs: [
      "Gulf Coast Palms provides professional palm tree trimming and coastal palm care throughout Perdido Key, FL. From the high-rise condominiums along the beach to waterfront homes on Old River and the Intracoastal Waterway, we deliver clean, precise palm care that protects property values and tree health.",
      "Perdido Key's barrier island location means palms face some of the most challenging coastal conditions in Northwest Florida — constant salt spray, sandy soil, high winds, and direct storm exposure. Our team understands these unique conditions and uses trimming techniques specifically designed to strengthen palms against these environmental stresses.",
      "Many Perdido Key properties feature mature palms that require careful, experienced handling. Overcutting or improper pruning — common mistakes from less experienced crews — can permanently weaken these trees and make them vulnerable to storm damage. Our approach prioritizes long-term palm health while delivering the manicured appearance that Perdido Key property owners expect.",
      "Whether you manage a beachfront condo association, own a waterfront home along the bay, or maintain a vacation rental property, our crew delivers reliable, high-quality palm care with minimal disruption to your property and your guests.",
    ],
    services: [
      "Professional palm trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Palm installations",
      "Safe palm removals",
      "Condo association & multi-property maintenance",
    ],
    whyChooseTitle: "Why Perdido Key Property Owners Choose Us",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with barrier island properties",
      "Licensed & insured professionals",
      "5-star rated across the Gulf Coast",
      "Specialists in storm-resilient palm care",
    ],
    whyChooseClosing: "Perdido Key's palms face tougher conditions than most — and they need a crew that understands that. We protect your investment with trimming techniques that promote stronger, healthier palms built to handle everything the Gulf throws at them.",
    ctaHeading: "Need palm care on Perdido Key?",
    ctaText: "Call or text today for a free quote.",
    images: [
      { ...job8, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job7, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job4, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Perdido Key FL | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming on Perdido Key, FL. Diamond cutting & condo palm care for barrier island properties. 5.0★ · 100+ reviews. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-pensacola-fl", "palm-tree-trimming-gulf-breeze-fl", "palm-tree-trimming-navarre-fl"],
    geo: { latitude: 30.3127, longitude: -87.4361 },
    neighborhoods: [
      "Perdido Key",
      "Old River",
      "Innerarity Point",
      "Ono Island",
      "Bahia Grande",
      "Lost Key",
      "Sandy Key",
      "Pensacola",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Innerarity Point and Old River homes with 1–6 palms. Salt-tolerant pruning and clean coastal appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Beachfront and waterfront estates wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "Condo & Multi-Property Maintenance",
        price: "Custom pricing",
        bestFor: "Beachfront condo associations and barrier island portfolios. Scheduled service with single-invoice billing.",
      },
    ],
    pricingNote:
      "Barrier island work often requires sectional rigging due to high winds and limited access — pricing reflects that. Free on-site quotes for any Perdido Key address.",
    testimonial: {
      quote:
        "Our beachfront condo had palms that hadn't been touched properly in years — they looked exhausted. Gulf Coast Palms restored them in a single visit and put us on a maintenance schedule. Best decision our board has made.",
      author: "Robert H., Perdido Key condo association",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Perdido Key's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost on Perdido Key?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you service Perdido Key beachfront condos?",
        a: "Yes — beachfront and Old River condo associations are a regular part of our route. We coordinate around guest schedules, deliver consistent appearance across the property, and provide single-invoice billing and board reporting.",
      },
      {
        q: "How does barrier island salt exposure affect palm care?",
        a: "Perdido Key palms face heavier salt spray, sandy soil, and stronger winds than mainland palms. We avoid overcutting (which weakens storm resistance), thin canopies properly, and recommend salt-tolerant species like Sabal, Canary Island Date, and Pindo Palms.",
      },
      {
        q: "When should Perdido Key palms be trimmed before hurricane season?",
        a: "April through early June is ideal — barrier island palms are among the most exposed in the region, so removing wind-projectile dead fronds before June 1 is especially important. Same-day storm-prep visits available when a named storm enters the Gulf.",
      },
      {
        q: "Can you diamond-cut Canary Island Date Palms on Perdido Key?",
        a: "Yes — diamond cutting is a popular request for Perdido Key beachfront and waterfront estates. The signature cross-hatch finish on Canary Island Date Palms gives properties a polished, resort-quality appearance.",
      },
      {
        q: "Do you handle storm cleanup on Perdido Key after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule a Perdido Key palm job?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer maintenance plans for Perdido Key condo associations?",
        a: "Yes — quarterly, biannual, and annual maintenance plans are available for Perdido Key HOAs, condo associations, and individual property owners. Plans include scheduled trimming, health inspections, fertilization, and priority storm response.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-niceville-fl",
    city: "Niceville",
    state: "FL",
    h1: "Palm Tree Trimming in Niceville, FL",
    subheading: "Professional Palm Care for Bluewater Bay, Twin Cities & Okaloosa County Homeowners",
    introParagraphs: [
      "Gulf Coast Palms delivers expert palm tree trimming and professional palm care throughout Niceville, FL and the surrounding Okaloosa County communities. From the established neighborhoods of Bluewater Bay and Rocky Bayou to newer developments near Niceville High School and the Boggy Bayou waterfront, our team provides clean, precise palm maintenance that enhances curb appeal and protects long-term tree health.",
      "Niceville's sheltered bayou setting creates a unique microclimate that supports a wide variety of palm species — from towering Washingtonia palms along commercial corridors to stately Canary Island Date Palms in residential yards. Our crew understands how each species responds to trimming and adjusts technique accordingly, ensuring healthy regrowth and a natural, balanced canopy.",
      "Many Niceville homeowners invest heavily in their landscaping, and palms are often the signature element that ties a property's look together. Improper trimming — whether overcutting live fronds or leaving seed pods and dead material — can undo years of growth and leave trees vulnerable to disease and storm damage. Our approach prioritizes preservation and long-term structural health.",
      "We serve individual homeowners, HOA communities like those in Bluewater Bay and Swift Creek, and commercial properties along John Sims Parkway and the College Boulevard corridor. Whether you need a single palm trimmed or a full property maintenance program, we bring the same level of professionalism and attention to detail to every job in Niceville.",
    ],
    services: [
      "Palm tree trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Palm installations & replacements",
      "Safe palm removals",
      "HOA & commercial property maintenance",
    ],
    whyChooseTitle: "Why Niceville Homeowners Choose Gulf Coast Palms",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with Bluewater Bay & Rocky Bayou properties",
      "Licensed & insured professionals",
      "5-star rated across Okaloosa County",
      "Locally owned & operated",
    ],
    whyChooseClosing: "Niceville's tree-lined neighborhoods deserve palm care that matches the community's high standards. We protect your investment with expert trimming that promotes stronger, healthier palms built to thrive in Northwest Florida's coastal climate.",
    ctaHeading: "Need palm tree trimming in Niceville?",
    ctaText: "Call or text today for a free quote.",
    images: [
      { ...job4, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job8, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job11, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Niceville FL | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming in Niceville, FL. Bluewater Bay, Rocky Bayou & Twin Cities. 5.0★ · 100+ reviews · Free estimates. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-fort-walton-beach-fl", "palm-tree-trimming-destin-fl", "palm-tree-trimming-navarre-fl"],
    geo: { latitude: 30.5169, longitude: -86.4823 },
    neighborhoods: [
      "Niceville",
      "Bluewater Bay",
      "Rocky Bayou",
      "Swift Creek",
      "Boggy Bayou",
      "Valparaiso",
      "Deer Moss Creek",
      "Twin Cities",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Bluewater Bay and Rocky Bayou homes with 1–6 palms. Routine maintenance, dead frond removal, and a clean residential look.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Established estates and Bluewater Bay homes wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "HOA & Commercial Maintenance",
        price: "Custom pricing",
        bestFor: "Bluewater Bay, Swift Creek HOAs, and commercial properties along John Sims Parkway. Scheduled service with single-invoice billing.",
      },
    ],
    pricingNote:
      "Niceville pricing reflects palm height, species, density, and access. Free on-site quotes for any Niceville address.",
    testimonial: {
      quote:
        "We've used Gulf Coast Palms for our Bluewater Bay home for the past few years. Always on time, fair pricing, and the palms have never looked better. They actually care about the long-term health of the trees, not just the cut.",
      author: "Susan B., Bluewater Bay homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Niceville's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Niceville?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you service Bluewater Bay HOAs and communities?",
        a: "Yes — Bluewater Bay and surrounding HOA communities are a regular part of our Niceville route. We provide scheduled trimming, single-invoice billing, board reporting, and consistent quality across every palm in the community.",
      },
      {
        q: "When should Niceville palms be trimmed before storms?",
        a: "April through early June is ideal — even though Niceville's bayou setting offers some shelter, palms here still benefit from a pre-season cleanup. Removing dead fronds before June 1 reduces wind-projectile risk during summer storms.",
      },
      {
        q: "What palm species grow best in Niceville?",
        a: "Niceville's sheltered bayou microclimate supports Sabal Palms, Canary Island Date Palms, Mediterranean Fan Palms, Pindo Palms, and Washingtonia Palms. We can recommend the right species for your sun exposure, soil, and design goals.",
      },
      {
        q: "Can you diamond-cut Canary Island Date Palms in Niceville?",
        a: "Yes — diamond cutting is one of our specialties and a popular choice for Bluewater Bay estates. The signature cross-hatch finish creates a polished look that matches the community's high landscape standards.",
      },
      {
        q: "Do you handle storm-damaged palm removal in Niceville?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule palm service in Niceville?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer recurring maintenance plans for Niceville properties?",
        a: "Yes — quarterly, biannual, and annual plans are available for Niceville homeowners, HOAs, and commercial properties. Plans include scheduled trimming, health inspections, fertilization, and priority storm response.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-mary-esther-fl",
    city: "Mary Esther",
    state: "FL",
    h1: "Palm Tree Trimming in Mary Esther, FL",
    subheading: "Expert Palm Care Near Hurlburt Field — Serving Homes, Rentals & Commercial Properties",
    introParagraphs: [
      "Gulf Coast Palms provides professional palm tree trimming and maintenance throughout Mary Esther, FL. Situated between Fort Walton Beach and Navarre along the Santa Rosa Sound, Mary Esther is home to a mix of military families near Hurlburt Field, long-time residents, and vacation rental owners — all of whom benefit from well-maintained, healthy palms that withstand Florida's coastal conditions.",
      "Our team regularly serves the neighborhoods along Mary Esther Boulevard, the waterfront communities near Santa Rosa Sound, and the established residential areas surrounding Hurlburt Field. We understand that many Mary Esther property owners are looking for reliable, consistent palm care from a crew they can trust — especially military families who may be deployed or relocating and need dependable service while they're away.",
      "Mary Esther's coastal proximity means palms face salt exposure, sandy soil, and seasonal storms that demand specialized trimming techniques. Our crew uses industry-best practices that strengthen each palm's natural storm resistance while delivering the clean, manicured appearance that enhances property values throughout the community.",
      "Whether you own a family home near the base, manage a rental property along the waterfront, or oversee a commercial property on Mary Esther Boulevard, Gulf Coast Palms delivers professional results with reliable scheduling and transparent pricing. We're the palm specialists that Mary Esther property owners count on season after season.",
    ],
    services: [
      "Palm tree trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Palm installations",
      "Safe palm removals",
      "Rental property & commercial maintenance",
    ],
    whyChooseTitle: "Why Mary Esther Property Owners Trust Us",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Trusted by military families & property managers",
      "Licensed & insured professionals",
      "5-star rated across the Emerald Coast",
      "Reliable scheduling for absentee owners",
    ],
    whyChooseClosing: "Mary Esther homeowners and property managers need a palm care team that shows up on time, does the job right, and keeps their properties looking great year-round. That's exactly what we deliver — professional palm care with zero surprises.",
    ctaHeading: "Need palm tree trimming in Mary Esther?",
    ctaText: "Call or text today for a free estimate.",
    images: [
      { ...job6, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job3, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job9, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Mary Esther FL | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming in Mary Esther, FL. Trusted by military families & property managers near Hurlburt Field. 5.0★ · 100+ reviews. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-fort-walton-beach-fl", "palm-tree-trimming-navarre-fl", "palm-tree-trimming-destin-fl"],
    geo: { latitude: 30.4099, longitude: -86.6604 },
    neighborhoods: [
      "Mary Esther",
      "Hurlburt Field",
      "Santa Rosa Sound",
      "Mary Esther Boulevard",
      "Beal Parkway corridor",
      "Wright",
      "Fort Walton Beach",
      "Cinco Bayou",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Single-family homes near Hurlburt Field with 1–6 palms. Routine maintenance and a clean residential appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Sound-front and waterfront properties wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "Rental & Commercial Maintenance",
        price: "Custom pricing",
        bestFor: "Rental properties, commercial buildings on Mary Esther Boulevard, and absentee-owner programs. Single-invoice billing available.",
      },
    ],
    pricingNote:
      "Pricing varies by palm height, species, density, and access. We're especially experienced supporting absentee owners and military families with reliable, scheduled service.",
    testimonial: {
      quote:
        "We were stationed at Hurlburt and away for months at a time. Gulf Coast Palms kept our palms looking great while we were gone, sent photos after every visit, and never overcharged. Highly recommend for any military family in the area.",
      author: "Capt. James M., Mary Esther homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Mary Esther's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Mary Esther?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you work with military families and absentee owners in Mary Esther?",
        a: "Yes — we regularly support military families stationed at Hurlburt Field and other absentee owners. We schedule reliably, send photos after every visit, accept email/text approvals, and provide single-invoice billing for rental property managers.",
      },
      {
        q: "When should Mary Esther palms be trimmed before hurricane season?",
        a: "April through early June is ideal. Removing dead fronds before June 1 reduces wind-projectile risk — important for sound-front and waterfront Mary Esther properties exposed to Gulf storms.",
      },
      {
        q: "What palm species grow well in Mary Esther?",
        a: "Sabal Palms, Canary Island Date Palms, Mediterranean Fan Palms, Pindo Palms, and Washingtonia Palms all do well in Mary Esther's coastal conditions. Coconut Palms struggle here long-term and aren't recommended.",
      },
      {
        q: "Can you diamond-cut palms in Mary Esther?",
        a: "Yes — diamond cutting is available across Mary Esther, especially popular at sound-front and waterfront properties. The signature cross-hatch finish on Canary Island Date Palms creates a polished, resort-quality appearance.",
      },
      {
        q: "Do you handle storm cleanup in Mary Esther after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule palm service in Mary Esther?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
      {
        q: "Do you offer recurring maintenance plans for rental properties in Mary Esther?",
        a: "Yes — quarterly, biannual, and annual plans are available for Mary Esther homeowners and rental properties. Plans include scheduled trimming, health inspections, fertilization, and priority storm response, with photo reporting after each visit.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-santa-rosa-beach-fl",
    city: "Santa Rosa Beach",
    state: "FL",
    h1: "Palm Tree Trimming in Santa Rosa Beach, FL",
    subheading: "Premium Palm Care for 30A's Most Prestigious Coastal Communities",
    introParagraphs: [
      "Gulf Coast Palms provides premium palm tree trimming and professional palm care throughout Santa Rosa Beach, FL — the heart of the 30A corridor. From the architecturally distinctive communities of WaterColor and WaterSound to the luxury estates along the Gulf and the residential neighborhoods off Highway 395, our team delivers resort-quality palm care that matches the area's exceptional standards.",
      "Santa Rosa Beach anchors the eastern end of the 30A corridor, where property values are among the highest in Northwest Florida. Palms play a central role in the coastal aesthetic that defines these communities, and property owners here expect nothing less than perfection. Our diamond cutting technique, precision pruning, and meticulous cleanup ensure every property looks its absolute best.",
      "The vacation rental market in Santa Rosa Beach is intensely competitive, and curb appeal directly impacts booking rates and guest reviews. We work with property management companies, vacation rental owners, and HOA boards throughout the 30A corridor to maintain palms on regular schedules that keep properties guest-ready year-round — even during peak hurricane season.",
      "Whether you own a luxury home in WaterSound Origins, manage a rental in WaterColor, or oversee a commercial property along Highway 98, our crew brings deep experience with Santa Rosa Beach's specific landscape requirements. We understand the design guidelines, HOA standards, and coastal conditions that make palm care along 30A unique.",
    ],
    services: [
      "Premium palm trimming & crown shaping",
      "Signature diamond cutting",
      "Trunk skinning & detailing",
      "Palm installations for new landscapes",
      "Safe removals with full cleanup",
      "30A community & vacation rental programs",
    ],
    whyChooseTitle: "Why Santa Rosa Beach Properties Choose Us",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with WaterColor, WaterSound & 30A communities",
      "Diamond cutting specialists",
      "Licensed & insured",
      "Trusted by 30A's top property managers",
    ],
    whyChooseClosing: "Santa Rosa Beach properties represent significant investments, and the palms on those properties deserve care from specialists who understand what's at stake. We deliver the precision, consistency, and professionalism that 30A's most discerning property owners expect.",
    ctaHeading: "Need palm care in Santa Rosa Beach?",
    ctaText: "Call or text for a free quote on any 30A property.",
    images: [
      { ...job11, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job5, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job2, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Santa Rosa Beach FL | 30A | Gulf Coast Palms",
    metaDescription: "Premium palm tree trimming in Santa Rosa Beach, FL. WaterColor, WaterSound & 30A luxury homes. 5.0★ · 100+ reviews · Free estimates. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-30a-fl", "palm-tree-trimming-destin-fl", "palm-tree-trimming-fort-walton-beach-fl"],
    geo: { latitude: 30.3658, longitude: -86.2161 },
    neighborhoods: [
      "Santa Rosa Beach",
      "WaterColor",
      "WaterSound",
      "WaterSound Origins",
      "Dune Allen Beach",
      "Blue Mountain Beach",
      "Gulf Place",
      "Point Washington",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Point Washington and Dune Allen homes with 1–6 palms. Routine maintenance and clean coastal appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "WaterColor, WaterSound, and Gulf-front estates wanting the resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "30A Community & Rental Programs",
        price: "Custom pricing",
        bestFor: "WaterColor and WaterSound HOAs, vacation rental portfolios, and luxury developments. Scheduled service to keep properties guest-ready.",
      },
    ],
    pricingNote:
      "Santa Rosa Beach pricing reflects the precision and finish quality 30A communities expect. Free on-site quotes for any Santa Rosa Beach address.",
    testimonial: {
      quote:
        "Our home in WaterSound Origins finally has palms that match the rest of the community's standards. Gulf Coast Palms knew exactly what we needed and the diamond cuts are flawless. Will absolutely use them again.",
      author: "Christopher D., WaterSound homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Santa Rosa Beach's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Santa Rosa Beach?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you work with WaterColor and WaterSound HOAs?",
        a: "Yes — WaterColor and WaterSound communities are a regular part of our 30A route. We comply with HOA architectural standards, schedule around community calendars, and provide single-invoice billing and consistent quality across every palm.",
      },
      {
        q: "Do you service Santa Rosa Beach vacation rentals?",
        a: "Yes — vacation rentals are a major part of our Santa Rosa Beach work. We schedule around guest turnovers, maintain consistent appearance for listing photos, and offer single-invoice billing for property management companies.",
      },
      {
        q: "When should Santa Rosa Beach palms be trimmed before hurricane season?",
        a: "April through early June is the ideal window. Gulf-front properties especially benefit from a pre-season cleanup that removes wind-projectile dead fronds before storms arrive.",
      },
      {
        q: "What palm species do best in Santa Rosa Beach?",
        a: "Sabal Palms, Canary Island Date Palms, Mediterranean Fan Palms, and Pindo Palms all thrive in 30A's coastal conditions. We can recommend species that meet your community's design guidelines and your specific exposure.",
      },
      {
        q: "Can you diamond-cut Canary Island Date Palms in Santa Rosa Beach?",
        a: "Yes — diamond cutting is one of our most-requested services in Santa Rosa Beach. The signature cross-hatch finish gives Canary Island Date Palms the polished, resort-quality look that defines 30A's premier communities.",
      },
      {
        q: "Do you handle storm cleanup in Santa Rosa Beach after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "Do you offer ongoing programs for Santa Rosa Beach properties?",
        a: "Yes — quarterly, biannual, and annual maintenance programs are available for Santa Rosa Beach HOAs, rental portfolios, and luxury homeowners. Programs include scheduled trimming, health inspections, fertilization, and priority storm response.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-pace-fl",
    city: "Pace",
    state: "FL",
    h1: "Palm Tree Trimming in Pace, FL",
    subheading: "Reliable Palm Care for Santa Rosa County's Fastest-Growing Community",
    introParagraphs: [
      "Gulf Coast Palms brings professional palm tree trimming and expert palm care to Pace, FL — one of Santa Rosa County's fastest-growing communities. As new neighborhoods and commercial developments continue to expand north of the coast, more Pace homeowners are discovering that their palms need the same level of professional attention that coastal properties receive.",
      "Pace sits slightly inland from the Gulf, which means palms here face a different set of challenges than their beachside counterparts. While salt exposure is reduced, Pace properties deal with clay-heavy soil, drainage issues, and temperature swings that can stress palms if they're not properly maintained. Our crew understands these inland conditions and adjusts our trimming and care approach accordingly.",
      "The established neighborhoods along Woodbine Road, the growing communities near Pace High School, and the commercial corridors along Highway 90 all feature palms that benefit from regular professional trimming. Many Pace homeowners initially try DIY palm care but quickly realize that proper trimming requires specialized tools, technique, and knowledge that prevent long-term damage.",
      "Whether you have a few palms in your front yard, a row of Sabal palms lining your driveway, or a commercial property that needs regular maintenance, Gulf Coast Palms provides Pace with the same high-quality service we deliver across the entire Emerald Coast. We're your local palm specialists — just a quick drive up Highway 87.",
    ],
    services: [
      "Palm tree trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Palm installations",
      "Safe palm removals",
      "Residential & commercial maintenance",
    ],
    whyChooseTitle: "Why Pace Homeowners Choose Gulf Coast Palms",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experience with inland Santa Rosa County properties",
      "Licensed & insured professionals",
      "5-star rated locally",
      "Locally owned & operated",
    ],
    whyChooseClosing: "Pace may be a few miles from the beach, but your palms still deserve expert care. We bring coastal-grade professionalism to every Pace property, ensuring your palms stay healthy, beautiful, and ready for whatever Florida weather brings.",
    ctaHeading: "Need palm tree trimming in Pace?",
    ctaText: "Call or text today for a free estimate.",
    images: [
      { ...job7, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job1, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job10, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Pace FL | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming in Pace, FL. Serving Santa Rosa County's fastest-growing community. 5.0★ · 100+ reviews · Free estimates. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-pensacola-fl", "palm-tree-trimming-navarre-fl", "palm-tree-trimming-gulf-breeze-fl"],
    geo: { latitude: 30.5994, longitude: -87.1614 },
    neighborhoods: [
      "Pace",
      "Woodbine Road",
      "Highway 90 corridor",
      "Pea Ridge",
      "Stonebrook",
      "Ashley Plantation",
      "Bristol Park",
      "Highway 87 corridor",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Single-family Pace homes with 1–6 palms. Routine maintenance, dead frond removal, and a clean residential look.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Established Pace estates wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "Residential & Commercial Maintenance",
        price: "Custom pricing",
        bestFor: "HOAs, businesses along Highway 90, and multi-property portfolios. Scheduled service with single-invoice billing.",
      },
    ],
    pricingNote:
      "Pricing reflects palm height, species, density, and access. Free on-site quotes for any Pace address — including newer developments off Highway 87.",
    testimonial: {
      quote:
        "We didn't think anyone outside of the coast would drive up to Pace for palm work. Gulf Coast Palms came out the next day, gave us a fair quote, and the job was perfect. Will definitely use them again.",
      author: "Karen S., Pace homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Pace's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Pace?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you actually drive up to Pace from the coast?",
        a: "Yes — Pace is a regular part of our route. We're just a quick drive up Highway 87 and we serve Pace homeowners with the same professionalism and pricing as our coastal customers.",
      },
      {
        q: "How does Pace's inland climate affect palm care?",
        a: "Pace palms face less salt exposure than coastal palms but deal with clay-heavy soil, drainage challenges, and slightly cooler winter temperatures. We adjust our trimming, fertilization, and species recommendations to suit these inland conditions.",
      },
      {
        q: "What palm species do best in Pace?",
        a: "Sabal Palms (Florida's hardy state tree), Mediterranean Fan Palms, Pindo Palms, and Windmill Palms all do well in Pace's slightly cooler, inland climate. We can recommend species suited to your specific yard and goals.",
      },
      {
        q: "When should Pace palms be trimmed?",
        a: "April through early June is ideal — even inland palms benefit from a pre-summer cleanup. Removing dead fronds reduces wind-projectile risk during the storm systems that occasionally reach Santa Rosa County.",
      },
      {
        q: "Can you diamond-cut Canary Island Date Palms in Pace?",
        a: "Yes — diamond cutting is available across Pace and is a popular choice for established estates wanting a polished, resort-grade look on their Canary Island Date Palms.",
      },
      {
        q: "Do you handle storm-damaged palm removal in Pace?",
        a: "Yes — we provide priority emergency response across Pace and Santa Rosa County after storms. We handle limb removal, full palm removals, lean correction, and complete cleanup.",
      },
      {
        q: "How quickly can you get to a Pace property?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-milton-fl",
    city: "Milton",
    state: "FL",
    h1: "Palm Tree Trimming in Milton, FL",
    subheading: "Expert Palm Care for Milton & Santa Rosa County — From the Blackwater River to Highway 90",
    introParagraphs: [
      "Gulf Coast Palms provides professional palm tree trimming and maintenance services to homeowners and businesses throughout Milton, FL — the county seat of Santa Rosa County. From the historic downtown district along Willing Street to the growing residential developments along Avalon Boulevard and Highway 87, our team delivers clean, expert palm care that keeps Milton properties looking their best.",
      "Milton's position along the Blackwater River and its slightly inland location create growing conditions that differ from the coastal communities we serve. Palms in Milton may face cooler winter temperatures, different soil compositions, and less salt exposure — but they still require proper professional trimming to maintain health and appearance. Our crew adapts our techniques for Milton's specific conditions.",
      "As Santa Rosa County's seat of government and a hub for local commerce, Milton's commercial properties — from the businesses along Stewart Street to the shopping centers on Highway 90 — rely on well-maintained landscaping to attract customers and maintain professional appearances. Palms are a key element of that curb appeal, and regular trimming keeps them looking sharp year-round.",
      "Whether you're a homeowner in one of Milton's established neighborhoods, a business owner downtown, or a property manager overseeing residential developments in the growing eastern corridor, Gulf Coast Palms brings the same expertise and attention to detail that has made us the trusted palm care provider across the entire Emerald Coast region.",
    ],
    services: [
      "Palm tree trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Palm installations",
      "Safe palm removals",
      "Commercial & residential maintenance",
    ],
    whyChooseTitle: "Why Milton Property Owners Trust Gulf Coast Palms",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Familiar with Santa Rosa County's inland conditions",
      "Licensed & insured professionals",
      "5-star rated across NW Florida",
      "Locally owned & operated",
    ],
    whyChooseClosing: "Milton's palms may be a few miles from the shore, but they deserve the same level of expert care. Our team brings decades of combined experience to every Milton property, ensuring palms that are healthy, beautiful, and structurally sound through every season.",
    ctaHeading: "Need palm tree trimming in Milton?",
    ctaText: "Call or text today for a free quote.",
    images: [
      { ...job5, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job9, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job3, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Milton FL | Gulf Coast Palms",
    metaDescription: "Professional palm tree trimming in Milton, FL. Serving Santa Rosa County's seat from Blackwater River to Highway 90. 5.0★ · 100+ reviews. (850) 910-1290.",
    nearbyLinks: ["palm-tree-trimming-pace-fl", "palm-tree-trimming-pensacola-fl", "palm-tree-trimming-navarre-fl"],
    geo: { latitude: 30.6327, longitude: -87.0397 },
    neighborhoods: [
      "Milton",
      "Downtown Milton",
      "Blackwater River",
      "Avalon Boulevard",
      "Highway 90",
      "Highway 87",
      "East Milton",
      "Bagdad",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor: "Single-family Milton homes with 1–6 palms. Routine maintenance and a clean residential appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor: "Established Milton estates wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "Commercial & Residential Maintenance",
        price: "Custom pricing",
        bestFor: "Downtown Milton businesses, Highway 90 commercial properties, and HOAs. Scheduled service with single-invoice billing.",
      },
    ],
    pricingNote:
      "Pricing reflects palm height, species, density, and access. Free on-site quotes for any Milton or East Milton address.",
    testimonial: {
      quote:
        "Our shop on Highway 90 needed the palms out front cleaned up before a busy weekend. Gulf Coast Palms came out next day, did a beautiful job, and the price was very fair. Customers immediately noticed.",
      author: "Tom R., Milton business owner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Milton's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Milton?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you service commercial properties in Milton?",
        a: "Yes — downtown Milton businesses, shopping centers along Highway 90, and offices on Stewart Street are all part of our regular Milton route. We provide scheduled trimming, single-invoice billing, and after-hours work when needed.",
      },
      {
        q: "How does Milton's inland climate affect palm care?",
        a: "Milton palms face less salt exposure than coastal palms but deal with cooler winters, different soil composition, and occasional flooding near the Blackwater River. We adjust our trimming, fertilization, and species recommendations accordingly.",
      },
      {
        q: "What palm species do best in Milton?",
        a: "Sabal Palms, Mediterranean Fan Palms, Pindo Palms, and Windmill Palms all handle Milton's slightly cooler inland climate well. Cold-sensitive species like Coconut Palms aren't a good fit here long-term.",
      },
      {
        q: "When should Milton palms be trimmed?",
        a: "April through early June is ideal. Even inland palms benefit from a pre-summer cleanup that removes dead fronds and reduces wind-projectile risk during summer thunderstorms and any tropical systems that reach Santa Rosa County.",
      },
      {
        q: "Can you diamond-cut palms in Milton?",
        a: "Yes — diamond cutting is available across Milton and is a popular choice for established estates wanting a polished, resort-grade finish on their Canary Island Date Palms.",
      },
      {
        q: "Do you handle storm-damaged palm removal in Milton?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule palm service in Milton?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-crestview-fl",
    city: "Crestview",
    state: "FL",
    h1: "Palm Tree Trimming in Crestview, FL",
    subheading: "Cold-Hardy Palm Care, Diamond Cutting & Storm Cleanup for Okaloosa County's Largest Inland City",
    introParagraphs: [
      "Gulf Coast Palms serves homeowners, HOAs, and commercial properties throughout Crestview, FL — the county seat of Okaloosa County and the largest city in the region's inland corridor. From the established neighborhoods off Ferdon Boulevard and PJ Adams Parkway to the newer developments near Duke Field and along Highway 90, our crew delivers precise, professional palm care that keeps Crestview properties looking sharp year-round.",
      "Crestview sits roughly 25 miles inland from the coast, which changes what proper palm care looks like. Winters are colder than in Destin or Fort Walton Beach, salt exposure is much lower, and soils are heavier and more clay-rich. Cold-hardy species — Sabal, Windmill, Pindo, and Mediterranean Fan Palms — thrive here, while more tropical varieties often struggle without protection. Our team knows which palms perform well in 32536 and 32539, and we trim, feed, and protect them accordingly.",
      "Storm cleanup is another key part of what we do in Crestview. Tropical systems that reach this far inland typically arrive as heavy rain and wind bands rather than direct hits, but downed fronds, leaning palms, and split trunks are still common after severe weather. We provide priority emergency response across Crestview and the surrounding Okaloosa County corridor — Baker, Laurel Hill, Milligan, and the North Okaloosa area — with insurance-direct billing available when authorized.",
      "Whether you own a single Sabal at your Crestview home, manage a commercial property along Highway 85 or Highway 90, or oversee a residential HOA, Gulf Coast Palms brings the same expertise, equipment, and attention to detail that has made us the trusted palm care provider across the entire Emerald Coast — from Perdido Key east to 30A and now north into Crestview and inland Okaloosa County.",
    ],
    services: [
      "Palm tree trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Cold-hardy palm installations",
      "Safe palm removals",
      "Post-storm cleanup & insurance documentation",
    ],
    whyChooseTitle: "Why Crestview Property Owners Choose Gulf Coast Palms",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with cold-hardy inland palm species",
      "Licensed & insured professionals",
      "5-star rated across NW Florida — 100+ Google reviews",
      "Priority storm & emergency response into Okaloosa County",
    ],
    whyChooseClosing:
      "Crestview may be a drive from the coast, but inland palms deserve the same expert care as the ones lining 30A. Our crew brings coastal-grade precision and full commercial equipment to every Crestview property — no shortcuts, no over-cutting, no surprises on the invoice.",
    ctaHeading: "Need palm tree trimming in Crestview?",
    ctaText: "Call or text today for a free quote — we serve Crestview, Baker, Laurel Hill, and North Okaloosa County.",
    images: [
      { ...job7, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job4, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job11, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Crestview FL | Gulf Coast Palms",
    metaDescription:
      "Palm tree trimming in Crestview, FL. Cold-hardy species, storm cleanup, diamond cutting & precision inland palm care. 5.0★ · 100+ reviews · (850) 910-1290.",
    nearbyLinks: [
      "palm-tree-trimming-niceville-fl",
      "palm-tree-trimming-fort-walton-beach-fl",
      "palm-tree-trimming-milton-fl",
    ],
    geo: { latitude: 30.7621, longitude: -86.5708 },
    neighborhoods: [
      "Crestview",
      "Downtown Crestview",
      "Ferdon Boulevard",
      "PJ Adams Parkway",
      "Highway 85",
      "Highway 90",
      "Duke Field",
      "Baker",
      "Laurel Hill",
      "North Okaloosa",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor:
          "Crestview homes with 1–6 cold-hardy palms. Routine dead-frond removal, clean residential appearance, and pre-summer cleanup.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor:
          "Established Crestview estates and Highway 85 commercial properties wanting a polished, resort-grade Canary Island Date Palm finish.",
      },
      {
        name: "HOA & Commercial Maintenance",
        price: "Custom pricing",
        bestFor:
          "Crestview HOAs, retail centers, and offices along Highway 90. Scheduled service, single-invoice billing, and after-hours work when needed.",
      },
    ],
    pricingNote:
      "Pricing reflects palm height, species, density, and access. Free on-site quotes anywhere in Crestview, Baker, Laurel Hill, and North Okaloosa County.",
    testimonial: {
      quote:
        "We're 30 minutes off the coast and most palm companies wouldn't drive out. Gulf Coast Palms showed up on time, did a clean, professional job on our Sabals, and hauled everything away. Fair price, no upsell — we'll definitely have them back.",
      author: "Danielle W., Crestview homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Okaloosa County's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "How much does palm tree trimming cost in Crestview?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Do you actually service Crestview, or just the coast?",
        a: "Yes — Crestview and North Okaloosa County are part of our regular route. We schedule Crestview jobs alongside Niceville and Fort Walton Beach work so drive time doesn't inflate your invoice.",
      },
      {
        q: "Which palm species do best in Crestview's inland climate?",
        a: "Cold-hardy species handle Crestview's winters best: Sabal Palm (Florida's state tree), Windmill Palm, Pindo Palm, Mediterranean Fan Palm, and Needle Palm. Coconut Palms and other tropical species aren't a good fit long-term this far inland.",
      },
      {
        q: "When should Crestview palms be trimmed?",
        a: "April through early June is ideal. That timing removes dead fronds before summer storms and thunderstorm season, and gives palms plenty of energy for a strong growing season. Avoid heavy trimming during winter cold snaps.",
      },
      {
        q: "Can you diamond-cut palms in Crestview?",
        a: "Yes — diamond cutting is available across Crestview and is a popular choice for the mature Canary Island Date Palms found at established estates and commercial entrances.",
      },
      {
        q: "Do you handle storm-damaged palms in Crestview?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "How quickly can you schedule a Crestview job?",
        a: "Contact us with your city, ground-level photos and the work requested. We will discuss the estimate and available scheduling based on scope, safe access and conditions; no response date is guaranteed.",
      },
    ],
  },
  {
    slug: "palm-tree-trimming-perdido-fl",
    city: "Perdido",
    state: "FL",
    h1: "Palm Tree Trimming in Perdido, FL",
    subheading: "Coastal Palm Care for Perdido, Innerarity Point & the Bay-Front Communities West of Pensacola",
    introParagraphs: [
      "Perdido is the westernmost gateway to Florida's Emerald Coast — a stretch of bay-front neighborhoods, waterfront homes, and quiet coastal communities tucked between Pensacola and the Alabama line. Gulf Coast Palms provides professional palm tree trimming, installation, and removal throughout Perdido, Innerarity Point, and the Perdido Bay corridor.",
      "Waterfront palms in Perdido face constant salt spray, humid Gulf air, and unfiltered summer sun. Our trimming approach is built for those conditions — clean cuts, appropriate crown density, and species-specific care that protects long-term palm health instead of the aggressive overcuts that weaken storm-ready canopies.",
      "We work with homeowners along Innerarity Point Road, Perdido Bay, Bauer Road, and the Lillian Highway corridor, plus HOAs and short-term rental managers who need reliable, camera-ready palm care between guest turnovers. Same crew, same standards, same clean cleanup every visit.",
      "Perdido's proximity to the Gulf means storm prep isn't optional. We schedule pre-hurricane trimming from April through early June and provide priority response for wind-damaged or leaning palms after every named storm that impacts the western Panhandle.",
    ],
    services: [
      "Professional palm trimming & pruning",
      "Diamond cutting",
      "Trunk skinning",
      "Palm installations",
      "Safe palm removals",
      "Waterfront & HOA maintenance programs",
    ],
    whyChooseTitle: "Why Perdido Homeowners Choose Us",
    whyChoosePoints: [
      "Over a thousand properties served across the Emerald Coast",
      "Experienced with bay-front and salt-exposed properties",
      "Licensed & insured",
      "5-star rated across the Gulf Coast",
      "Locally owned & operated out of Navarre Beach",
    ],
    whyChooseClosing:
      "We treat Perdido palms the way we treat our own — properly thinned, cleanly cut, and set up for years of healthy growth. Whether you have a single Sabal in the front yard or a full waterfront row of Canary Island Date Palms, we handle it right.",
    ctaHeading: "Need palm care in Perdido?",
    ctaText: "Call or text today for a free quote.",
    images: [
      { ...job7, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job4, alt: "Palm property view from the Gulf Coast Palms work photo library" },
      { ...job8, alt: "Palm property view from the Gulf Coast Palms work photo library" },
    ],
    metaTitle: "Palm Tree Trimming Perdido FL | Gulf Coast Palms",
    metaDescription:
      "Palm tree trimming, installation & removal in Perdido, FL — Innerarity Point, Perdido Bay & the bay-front communities west of Pensacola. 5.0★ · (850) 910-1290.",
    nearbyLinks: [
      "palm-tree-trimming-perdido-key-fl",
      "palm-tree-trimming-pensacola-fl",
      "palm-tree-trimming-gulf-breeze-fl",
    ],
    geo: { latitude: 30.3691, longitude: -87.4392 },
    neighborhoods: [
      "Perdido",
      "Innerarity Point",
      "Perdido Bay",
      "Bauer Road",
      "Lillian Highway corridor",
      "Southwind",
      "Perdido Heights",
    ],
    pricingTiers: [
      {
        name: "Standard Palm Trimming",
        price: "Property-specific estimate",
        bestFor:
          "Perdido and Innerarity Point homes with 1–6 palms. Routine dead-frond removal and clean residential appearance.",
      },
      {
        name: "Premium Diamond Cutting",
        price: "Quoted by trunk scope",
        bestFor:
          "Bay-front and waterfront estates wanting a polished cross-hatch finish on mature Canary Island Date Palms.",
      },
      {
        name: "Waterfront & HOA Maintenance",
        price: "Custom pricing",
        bestFor:
          "Perdido Bay communities, HOAs, and multi-property rental portfolios. Scheduled service, consolidated invoicing, and priority storm response.",
      },
    ],
    pricingNote:
      "Pricing reflects palm height, species, density, and property access. Waterfront and bay-front lots often require sectional rigging. Free on-site quotes anywhere in Perdido.",
    testimonial: {
      quote:
        "Our place backs up to Perdido Bay and the palms take a beating from salt and wind. Gulf Coast Palms came out, trimmed everything up right, and gave us honest advice on which palms to keep and which to replace. Best palm crew we've hired in years.",
      author: "Kevin S., Innerarity Point homeowner",
      rating: 5,
    },
    ctaSubtext:
      "No hard sell. No upsell. Just an honest estimate from Perdido's trusted palm specialists.",
    ctaPrimaryLabel: "Text a Photo to (850) 910-1290",
    ctaSecondaryLabel: "or call us directly",
    faqs: [
      {
        q: "Do you service Perdido and Innerarity Point?",
        a: "Yes — Perdido, Innerarity Point, and the Perdido Bay corridor are part of our regular western Panhandle route. We often batch Perdido jobs with Perdido Key and west Pensacola work so drive time doesn't inflate your invoice.",
      },
      {
        q: "How much does palm trimming cost in Perdido?",
        a: "Pricing depends on palm height, species, condition, number of palms and property access. Request a free local estimate. Haul-away, stump work and trunk finishing are included only when stated in the written estimate.",
      },
      {
        q: "Which palms handle Perdido's salt exposure best?",
        a: "Sabal Palm, Canary Island Date Palm, Mediterranean Fan Palm, Pindo Palm, and Washingtonia Palm all handle bay-front and Gulf-adjacent salt exposure well. Coconut Palms don't survive long-term at this latitude. We're happy to advise on the best fit for your lot.",
      },
      {
        q: "When should Perdido palms be trimmed for hurricane season?",
        a: "April through early June is the ideal window — well before the June 1 start of Atlantic hurricane season. Removing dead, storm-vulnerable fronds early reduces wind-projectile risk and gives crowns time to stabilize.",
      },
      {
        q: "Do you handle storm-damaged palms in Perdido after hurricanes?",
        a: "We assess storm-damaged palms and discuss removal and debris handling where conditions allow safe access. Cleanup and haul-away must be confirmed in the written estimate. Contact your utility or emergency services for downed wires or immediate danger.",
      },
      {
        q: "Do you work with Perdido HOAs and rental managers?",
        a: "Yes — we maintain palms for HOAs, condo associations, and short-term rental portfolios throughout the Perdido area. Scheduled visits, consistent quality, single-invoice billing, and coordination with on-site managers between guest turnovers.",
      },
    ],
  },
];

export const getLocationBySlug = (slug: string): LocationData | undefined =>
  locations.find((l) => l.slug === slug);

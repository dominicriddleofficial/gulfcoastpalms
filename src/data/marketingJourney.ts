/** Public decision content shared by the live pages and initial HTML. */
export interface JourneyBlock {
  heading: string;
  paragraphs?: string[];
  list?: string[];
  links?: { label: string; href: string }[];
}
export const estimateScope = "Haul-away, stump work and trunk finishing are included only when stated in your written estimate. Confirm what will be removed, what will remain on-site and any separately quoted additions before approving work.";
export const photoAdvice = "From ground level, send a photo of the whole palm and crown, a closer view of the trunk boots, and a wide view showing gates, fences, nearby structures and access. Include the number of palms, your city and the result you want. Do not climb, stand under loose fronds or approach power lines to take photos.";
export const comparisonBlocks: JourneyBlock[] = [
  { heading: "Palm trimming vs. boot removal, trunk skinning and diamond cutting", paragraphs: ["Crown care and trunk appearance are different scopes. A trimmed crown does not mean the trunk has been skinned or diamond cut. Ask for the work and finish you want by name; suitability depends on the palm and its condition."] },
  { heading: "Palm trimming: work in the crown", paragraphs: ["Trimming addresses dead, damaged or loose fronds and agreed seed pods or flower stalks. The result is a tidier crown while retaining healthy green fronds. It does not automatically include removal of old leaf bases down the trunk."], links: [{label: "Discuss professional palm tree trimming", href: "/services/palm-tree-trimming"}] },
  { heading: "Boot removal and trunk skinning: a cleaner trunk", paragraphs: ["Boots are old leaf bases attached to the trunk. Boot removal describes taking off agreed dead material; trunk skinning describes the intended cleaned finish over an agreed trunk section. Neither means cutting into living trunk tissue. Ask which section is suitable, how much material will remain and whether crown trimming is separate."], links: [{label: "Explore palm trunk skinning", href: "/services/palm-tree-trunk-skinning"}] },
  { heading: "Diamond cutting: a patterned trunk finish", paragraphs: ["Diamond cutting shapes suitable remaining leaf-base stubs into a diamond or cross-hatch appearance rather than simply removing them for a smoother finish. Not every palm is a candidate. Specify the trunk section and desired appearance in the estimate; do not assume it is included with trimming or skinning."], links: [{label: "Explore palm diamond cutting", href: "/services/palm-diamond-cutting"}] },
  { heading: "Photos to send for a local estimate", paragraphs: [photoAdvice, estimateScope], links: [{label: "View existing-work palm photos", href: "/gallery"}, {label: "Request a palm care estimate", href: "/quote"}] },
];
export const pricingContent = {
  h1: "Palm Tree Cost & Your Local Estimate",
  subheading: "Every property is quoted individually. Plan palm trimming, removal, trunk finishing or installation on Florida’s Emerald Coast by comparing the work in your written estimate.",
  blocks: [
    { heading: "What affects your palm care quote?", paragraphs: ["Palm species, height, crown condition, time since maintenance, number of palms and property access all affect the work. Dense old fronds, bulky seed pods and restricted access can change the scope even when two palms are the same height. Photos help us understand your request; an on-site assessment may still be needed."], list: ["Identify each palm and the work requested.", "Show access, nearby structures and any material you want left on-site.", "Compare the same scope when reviewing estimates."], links: [{label: "Read the educational Florida trimming cost guide", href: "/learn/palm-tree-trimming-cost-florida"}] },
    ...comparisonBlocks,
    { heading: "Palm removal and stump work", paragraphs: ["Removal depends on height, trunk size, condition, surroundings and access. A removal estimate should identify the palm, debris handling and what will remain. Stump grinding, replanting and landscape repairs are separate discussions, not assumed parts of removal.", estimateScope], links: [{label: "Request palm removal scope", href: "/services/palm-tree-removal"}] },
    { heading: "Buying and installing palms", paragraphs: ["Installation pricing depends on the selected species and specimen size, quantity, delivery distance and site access. Confirm planting, root ball securing, initial watering and aftercare in the estimate. Our installations carry a 1-year establishment warranty; discuss its care requirements before approval."], links: [{label: "Explore palm installation", href: "/services/palm-tree-installation"}, {label: "Compare available palm species", href: "/palm-trees/buy"}] },
    { heading: "Request an estimate for your property", paragraphs: ["Tell us your city, the number of palms and whether you want crown care, trunk finishing, removal or installation. We serve the Emerald Coast from Perdido Key to 30A; use the service-area pages to check local coverage."], links: [{label: "Find your local service area", href: "/service-areas"}, {label: "Get a free written quote", href: "/quote"}] },
  ] satisfies JourneyBlock[],
};
export function journeyBlocks(subject: string): JourneyBlock[] {
  return [{ heading: `Plan ${subject} on the Emerald Coast`, paragraphs: ["For existing palms, discuss crown trimming separately from trunk finishing. For new palms, discuss species selection and installation access. Send ground-level photos and your city so the estimate matches your property.", estimateScope], links: [
    {label: "Palm tree trimming and crown care", href: "/services/palm-tree-trimming"},
    {label: "Palm selection and installation", href: "/services/palm-tree-installation"},
    {label: "Compare trimming and trunk finishes", href: "/palm-tree-cost"},
    {label: "Check your local service area", href: "/service-areas"},
    {label: "Request a local tree or palm quote", href: "/quote"},
  ] }];
}
export const galleryContent = {
  h1: "Palm Work Photo Gallery",
  subheading: "Existing photos from the Gulf Coast Palms work library. These are individual property views, not verified before-and-after pairs.",
  blocks: [{heading: "Planning work on your own palms", paragraphs: ["Use these views to discuss crown shape, trunk appearance and property access. A photo does not establish a species, town, job date or the work included in a quote.", photoAdvice], links: [{label: "Explore palm trimming", href: "/services/palm-tree-trimming"}, {label: "Compare trunk finishing options", href: "/palm-tree-cost"}, {label: "Browse tree services and palm care", href: "/services"}, {label: "Request a quote for your property", href: "/quote"}]}] satisfies JourneyBlock[],
};

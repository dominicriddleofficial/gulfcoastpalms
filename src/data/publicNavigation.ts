import { serviceNavLinks } from "./services";

export const publicResourceLinks = [
  { label: "Palm Care Guides", href: "/palm-trees/guides" },
  { label: "Palm Care Resource Center", href: "/learn" },
  { label: "Palm Work Gallery", href: "/gallery" },
  { label: "Emergency Palm Service", href: "/emergency-palm-service" },
];

/** Existing footer service paths plus the resource paths used by both renderers. */
export const publicFooterLinks = [
  ...serviceNavLinks.map(({ label, to }) => ({ label, href: to })),
  { label: "Maintenance Plans", href: "/palm-tree-maintenance-plans" },
  { label: "About Gulf Coast Palms", href: "/about" },
  ...publicResourceLinks,
];
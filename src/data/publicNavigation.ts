import { serviceNavLinks } from "./services";

export const publicResourceLinks = [
  { label: "Palm Care Guides", href: "/palm-trees/guides" },
  { label: "Palm Care Resource Center", href: "/learn" },
  { label: "Palm Work Gallery", href: "/gallery" },
  { label: "Emergency Palm Service", href: "/emergency-palm-service" },
];

export const companyLinks = [
  { label: "Referral Program", href: "/referral" },
  { label: "Holiday Lighting", href: "/holiday-lighting" },
  { label: "Careers", href: "/careers/gulf-coast-palms" },
];

export const policyLinks = [
  { label: "Terms of Service", href: "/terms-of-service" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Text Message Consent", href: "/text-consent" },
];

export const trimmerRoleLink = { label: "Palm tree trimmer role details", href: "/careers/palm-tree-trimmer" };

/** Existing footer service paths plus the resource paths used by both renderers. */
export const publicFooterLinks = [
  ...serviceNavLinks.map(({ label, to }) => ({ label, href: to })),
  { label: "Maintenance Plans", href: "/palm-tree-maintenance-plans" },
  { label: "About Gulf Coast Palms", href: "/about" },
  ...publicResourceLinks,
  ...companyLinks,
  ...policyLinks,
];

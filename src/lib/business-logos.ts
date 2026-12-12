import gcpLogo from "@/assets/logo.png";
import ppsLogo from "@/assets/logo-pps.png";
import gcpIcon from "@img/logo.png?w=168&format=webp&quality=88";
import ppsIcon from "@img/logo-pps.png?w=168&format=webp&quality=88";

// Compact app icons only. Document previews continue to use full-size art.
export const BUSINESS_ICONS: Record<string, string> = { GCP: gcpIcon, PPS: ppsIcon };

/**
 * Local fallback logos by business shortcode.
 * Used when business.logo_url is not set in the database.
 */
const LOGO_MAP: Record<string, string> = {
  GCP: gcpLogo,
  PPS: ppsLogo,
};

function normalizeShortcode(shortcode: string): string {
  return shortcode.trim().toUpperCase();
}

export function getFallbackBusinessLogo(shortcode: string): string | null {
  return LOGO_MAP[normalizeShortcode(shortcode)] ?? null;
}

export function getBusinessLogo(shortcode: string, dbLogoUrl?: string | null): string | null {
  if (dbLogoUrl?.trim()) return dbLogoUrl;
  return getFallbackBusinessLogo(shortcode);
}

export const BUSINESS_LOGOS = LOGO_MAP;

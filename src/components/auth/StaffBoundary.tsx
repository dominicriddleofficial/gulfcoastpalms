import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

import StaffSecurity from "./StaffSecurity";
import { prefetchRoute } from "@/lib/route-prefetch";

export default function StaffBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  // Load only the requested screen's code while the server verifies sign-in.
  // Rendering and data access still wait for the security boundary.
  useEffect(() => {
    if (window.self === window.top && pathname.startsWith("/platform")) prefetchRoute(pathname);
  }, [pathname]);
  if (window.self !== window.top && ["gulfcoastpalmservices.com", "www.gulfcoastpalmservices.com"].includes(location.hostname)) return null;
  if (!/^\/(platform|admin)(?:\/|$)/i.test(pathname)) return <>{children}</>;
  const base = pathname.startsWith("/admin") ? "/admin" : "/platform";
  const setupPath = "/platform/security";
  const login = "/platform/login?next=%2Fplatform%2Fsecurity";
  if (/\/login\/?$/i.test(pathname)) return <>{children}</>;
  return <StaffSecurity issuer="Gulf Coast Palms" home={base} login={login} setup={pathname.replace(/\/$/, "") === setupPath} offlinePath={base === "/platform" ? "/platform/offline" : undefined} offline={pathname === "/platform/offline"}>
    {children}
  </StaffSecurity>;
}

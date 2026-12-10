import { lazy, Suspense, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

const StaffSecurity = lazy(() => import("./StaffSecurity"));

export default function StaffBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  if (window.self !== window.top && ["gulfcoastpalmservices.com", "www.gulfcoastpalmservices.com"].includes(location.hostname)) return null;
  if (!/^\/(platform|admin)(?:\/|$)/i.test(pathname)) return <>{children}</>;
  const base = pathname.startsWith("/admin") ? "/admin" : "/platform";
  const setupPath = "/platform/security";
  const login = "/platform/login?next=%2Fplatform%2Fsecurity";
  if (/\/login\/?$/i.test(pathname)) return <>{children}</>;
  return <Suspense fallback={<p role="status" className="p-6">Checking sign-in…</p>}>
    <StaffSecurity issuer="Gulf Coast Palms" home={base} login={login} setup={pathname.replace(/\/$/, "") === setupPath} offlinePath={base === "/platform" ? "/platform/offline" : undefined} offline={pathname === "/platform/offline"}>
      {children}
    </StaffSecurity>
  </Suspense>;
}

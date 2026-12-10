import { Suspense, isValidElement } from "react";
import { createRoutesFromElements, matchRoutes, useRoutes } from "react-router-dom";
import { MarketingRoutes } from "./MarketingRoutes";
import { PublicRoutes } from "./PublicRoutes";
import RouteTracker from "@/components/RouteTracker";
import RouteIndexing from "@/seo/RouteIndexing";
import ErrorBoundary from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/toaster";

const routes = createRoutesFromElements(<>{MarketingRoutes()}{PublicRoutes()}</>);

export async function loadPublicPage(path: string) {
  const matches = matchRoutes(routes, path);
  const page = matches?.at(-1)?.route.element;
  if (isValidElement(page) && typeof page.type === "function" && "preload" in page.type) {
    await (page.type.preload as () => Promise<unknown>)();
  }
}

export function PublicSite() {
  const page = useRoutes(routes);
  return (
    <ErrorBoundary>
      <RouteTracker />
      <Suspense fallback={<div role="status" className="min-h-screen grid place-items-center">Loading…</div>}>
        {page}
      </Suspense>
      <RouteIndexing />
      <Toaster />
    </ErrorBoundary>
  );
}

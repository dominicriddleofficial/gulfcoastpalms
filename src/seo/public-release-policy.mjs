/** Established public service/resource pages, excluding campaign, career and account journeys. */
export function isDiscoveryTarget(path) {
  return path === "/" || path === "/services" || path.startsWith("/services/")
    || path === "/service-areas" || /^\/palm-tree-trimming-.+-fl$/.test(path)
    || path.startsWith("/palm-trees/") || path === "/learn" || path.startsWith("/learn/")
    || ["/palm-tree-cost", "/gallery", "/about", "/commercial", "/palm-tree-maintenance-plans",
      "/hoa-commercial-palm-maintenance", "/hurricane-palm-preparation", "/emergency-palm-service"].includes(path);
}

/** Traverse only canonical indexable documents; sitemap entries and scripts are not edges. */
export function reachablePages(graph, start = "/") {
  const seen = new Set([start]);
  const queue = [start];
  for (const page of queue) {
    for (const target of graph.get(page) ?? []) {
      if (!graph.has(target) || seen.has(target)) continue;
      seen.add(target);
      queue.push(target);
    }
  }
  return seen;
}

/** Check customer-facing text, metadata and schema, not private app chunks. */
export function publicPricingViolations(text) {
  return /\bminimum\b|\bmin\.?\s+(?:job|service|charge|price)|(?:job|service|call.?out)\s+(?:minimum|min\.?\b)|\b(?:starting|starts)\s+(?:at|from)\s*\$/i.test(text);
}
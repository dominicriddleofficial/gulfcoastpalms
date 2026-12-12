import { useEffect, useRef, useState, type ReactNode } from "react";

const PAGE_SIZE = 24;

// Only paginate the render. The caller filters, counts and resolves deep links
// against the entire dataset. Keep the manual control usable without an observer.
export default function RecordList<T>({ rows, children }: {
  rows: readonly T[];
  children: (row: T) => ReactNode;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const next = useRef<HTMLButtonElement>(null);
  const hasMore = rows.length > limit;
  useEffect(() => {
    const target = next.current;
    if (!target || !hasMore || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setLimit(current => Math.max(current, limit + PAGE_SIZE));
      }
    }, { rootMargin: "900px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, limit]);

  return <div className="space-y-2">
    {rows.slice(0, limit).map(children)}
    {hasMore && <button type="button" ref={next}
      className="w-full rounded-lg border border-border bg-card p-3 text-sm text-foreground"
      onClick={() => setLimit(limit + PAGE_SIZE)}>
      Show more ({limit} of {rows.length})
    </button>}
  </div>;
}

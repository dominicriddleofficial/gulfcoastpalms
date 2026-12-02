import { Link } from "react-router-dom";
import { WifiOff, RefreshCw, LogIn } from "lucide-react";
import { useOfflineMode } from "@/hooks/useOfflineMode";
import { usePlatformAuth, type RecoveryResult } from "@/hooks/usePlatformAuth";

function formatRelative(ts: number): string {
  if (!ts) return "recently";
  const mins = Math.floor(Math.max(0, Date.now() - ts) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

const RESULT_COPY: Partial<Record<RecoveryResult, string>> = {
  offline: "Still can't reach the server. Your saved schedule stays available — try again in a moment.",
  timeout: "The connection check took too long and was stopped. Try again.",
  expired: "You're connected, but your sign-in has expired. Sign in again to get back to your dashboard.",
  "no-access": "Your account no longer has access to this workspace.",
};

/**
 * Persistent amber banner shown while the platform runs in offline read-only
 * mode. Shows the live check in progress and an explicit result after every
 * manual or automatic retry. Amber #F4A825 family only — never coral.
 */
export default function OfflineModeBanner() {
  const { offline, savedAt } = useOfflineMode();
  const { retryConnection, recovery } = usePlatformAuth();

  if (!offline) return null;

  const checking = recovery.checking;
  const result = checking ? null : recovery.result;
  const resultCopy = result ? RESULT_COPY[result] : undefined;
  const expired = result === "expired";

  return (
    <div
      data-testid="offline-mode-banner"
      className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[12px]"
      style={{
        background: "rgba(244, 168, 37, 0.14)",
        borderBottom: "1px solid rgba(244, 168, 37, 0.35)",
        color: "#F7D9A0",
      }}
    >
      <span className="inline-flex items-start gap-2 min-w-0 flex-1">
        <WifiOff className="w-3.5 h-3.5 mt-[2px] shrink-0" aria-hidden />
        <span className="font-body leading-snug">
          Offline mode — showing your saved schedule. Some data may be out of date.
          Editing is disabled until the connection is back.
          <span className="opacity-80"> Saved {formatRelative(savedAt)}.</span>
          <span role="status" aria-live="polite" className="block mt-1 font-semibold" data-testid="offline-retry-status">
            {checking ? "Checking connection…" : resultCopy ?? ""}
          </span>
        </span>
      </span>
      <span className="inline-flex items-center gap-2">
        {expired && (
          <Link
            to="/platform/login?next=%2Fplatform&reauth=1"
            className="inline-flex items-center gap-1.5 rounded-full px-4 min-h-[44px] text-[12px] font-semibold"
            style={{ background: "#F4A825", color: "#1A1205" }}
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden />
            Sign in
          </Link>
        )}
        <button
          type="button"
          onClick={() => { if (!checking) void retryConnection(); }}
          disabled={checking}
          aria-busy={checking}
          className="inline-flex items-center gap-1.5 rounded-full px-4 min-h-[44px] text-[12px] font-semibold touch-manipulation hover:brightness-110 transition-[filter] disabled:opacity-70"
          style={{ background: "rgba(244,168,37,0.22)", color: "#FCEBC8" }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} aria-hidden />
          {checking ? "Checking…" : "Retry connection"}
        </button>
      </span>
    </div>
  );
}

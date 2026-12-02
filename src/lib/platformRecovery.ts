/**
 * Platform auth RECOVERY helpers (pure / storage-only, no React).
 *
 * Used by usePlatformAuth to decide, after a live server check, whether the
 * app may leave offline read-only mode and where an owner should land.
 */
import { isOutageError } from "@/lib/outageDetect";

export const RETURN_KEY = "platform_return_to";
export const CREW_INTENT_KEY = "platform_crew_intent";
export const CHECK_TIMEOUT_MS = 8000;

export type RecoveryResult = "online" | "offline" | "timeout" | "expired" | "no-access";

export class CheckTimeoutError extends Error {
  constructor() {
    super("Connection check timed out");
    this.name = "CheckTimeoutError";
  }
}

export function withTimeout<T>(p: PromiseLike<T>, ms = CHECK_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new CheckTimeoutError()), ms);
    Promise.resolve(p).then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

/** Error from a live server check → what the user should be told. */
export function classifyCheckError(err: unknown): Exclude<RecoveryResult, "online" | "no-access"> {
  if (err instanceof CheckTimeoutError) return "timeout";
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  if (isOutageError(err)) return "offline";
  const shape = (err && typeof err === "object" ? err : {}) as { status?: unknown; code?: unknown; name?: unknown; message?: unknown };
  const status = typeof shape.status === "number" ? shape.status : null;
  const msg = String(shape.message ?? "").toLowerCase();
  if (
    status === 401 || status === 403 || status === 400 ||
    shape.code === "PGRST301" || shape.code === "PGRST303" ||
    shape.name === "AuthSessionMissingError" ||
    /jwt|session|refresh token|not authenticated|expired/.test(msg)
  ) return "expired";
  return "offline";
}

function safePath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/platform") || raw.startsWith("//")) return null;
  if (raw.startsWith("/platform/login") || raw.startsWith("/platform/crew")) return null;
  return raw;
}

export function saveReturnPath(path: string): void {
  const safe = safePath(path);
  if (!safe) return;
  try { window.sessionStorage.setItem(RETURN_KEY, safe); } catch { /* ignore */ }
}

export function readReturnPath(): string | null {
  try { return safePath(window.sessionStorage.getItem(RETURN_KEY)); } catch { return null; }
}

export function clearReturnPath(): void {
  try { window.sessionStorage.removeItem(RETURN_KEY); } catch { /* ignore */ }
}

/**
 * Recorded ONLY from an explicit user click on an in-app Crew link, scoped
 * to the signed-in user. Never inferred from history keys, router state, a
 * bare /platform/crew URL or a page mount: older releases navigated owners
 * to crew themselves, and that history survives reloads.
 */
export function markCrewIntent(userId: string | null): void {
  if (!userId) return;
  try { window.sessionStorage.setItem(CREW_INTENT_KEY, userId); } catch { /* ignore */ }
}

export function hasCrewIntent(userId: string | null): boolean {
  if (!userId) return false;
  try { return window.sessionStorage.getItem(CREW_INTENT_KEY) === userId; } catch { return false; }
}

export function clearCrewIntent(): void {
  try { window.sessionStorage.removeItem(CREW_INTENT_KEY); } catch { /* ignore */ }
}

/**
 * Where to send a user once their session + workspace access were verified
 * live. Returns null to stay put.
 *
 *  • A saved return path (set when an outage pushed them to the crew view)
 *    wins when they are currently on that fallback view.
 *  • An owner sitting on /platform/crew who never chose crew in this tab
 *    (pushed there by an outage, or stranded there by an older release)
 *    goes to the dashboard.
 *  • Managers, crew and climbers are never moved by recovery; their normal
 *    role guards decide.
 */
export function resolveRecoveryRoute(input: {
  path: string;
  isOwner: boolean;
  returnTo: string | null;
  recoveredFromOffline: boolean;
  crewIntent: boolean;
}): string | null {
  const { path, isOwner, returnTo, recoveredFromOffline, crewIntent } = input;
  if (path !== "/platform/crew") return null;
  if (!isOwner) return null;
  if (returnTo) return returnTo;
  // Deliberate crew use in this tab is respected, even across an outage.
  if (crewIntent) return null;
  // Recovering from offline, or opened straight onto crew (stranded case).
  void recoveredFromOffline;
  return "/platform";
}

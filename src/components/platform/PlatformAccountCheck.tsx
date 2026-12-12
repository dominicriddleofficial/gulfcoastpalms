import { useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CheckedStaffId } from "@/contexts/CheckedStaffId";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { supabase } from "@/integrations/supabase/client";

type Status = "checking" | "ready" | "change" | "failed";

// Start the existing shell check alongside workspace resolution. A fresh check is
// required on every path, identity change, return from offline mode and retry.
// Never persist or cache the result in the query client.
export default function PlatformAccountCheck({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { userId, offlineMode, loading } = usePlatformAuth();
  const checkedId = useContext(CheckedStaffId);
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(() => ({ checkedId, pathname, offlineMode, attempt }),
    [checkedId, pathname, offlineMode, attempt]);
  const [result, setResult] = useState<{ request: typeof request; status: Status } | null>(null);

  useEffect(() => {
    const id = request.checkedId;
    if (!id || request.offlineMode || request.pathname === "/platform/change-password") return;
    let active = true;
    const finish = (status: Status) => {
      if (!active) return;
      active = false;
      window.clearTimeout(timer);
      setResult({ request, status });
    };
    const timer = window.setTimeout(() => finish("failed"), 8000);
    void (async () => {
      try {
        const { data, error } = await supabase.from("platform_user_profiles")
          .select("must_change_password").eq("user_id", id).maybeSingle();
        finish(error ? "failed" : data?.must_change_password ? "change" : "ready");
      } catch {
        finish("failed");
      }
    })();
    return () => { active = false; window.clearTimeout(timer); };
  }, [request]);

  // Recovery runs in PlatformAuthProvider above this gate. The existing
  // offline mode is read-only and password reset must remain reachable.
  if (offlineMode || pathname === "/platform/change-password") return <>{children}</>;
  const status = result?.request === request ? result.status : "checking";
  if (status === "change") return <Navigate to="/platform/change-password" replace />;
  if (status === "ready" && !loading && checkedId && checkedId === userId) return <>{children}</>;
  return <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
    <div className="space-y-4 max-w-sm">
      <p role="status">{status === "failed"
        ? "We could not verify your account requirements. Retry the connection."
        : "Checking account requirements…"}</p>
      {status === "failed" && <Button onClick={() => setAttempt(n => n + 1)}>Retry connection</Button>}
    </div>
  </div>;
}

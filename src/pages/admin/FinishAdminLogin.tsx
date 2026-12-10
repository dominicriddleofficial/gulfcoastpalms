import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

// StaffBoundary first completes any required second factor. The legacy sign-in
// can then check its original admin-only role with the verified session.
export default function FinishAdminLogin() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function finish() {
      const identity = await supabase.auth.getUser();
      if (!active) return;
      const user = identity.data.user;
      if (identity.error || !user) { navigate("/admin/login", { replace: true }); return; }
      const roles = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      if (!active) return;
      if (roles.error) { setError("Unable to check admin access. Reconnect and try again."); return; }
      if (roles.data?.some(r => r.role === "admin")) { navigate("/admin", { replace: true }); return; }
      await supabase.auth.signOut({ scope: "local" });
      if (active) setError("This account does not have admin access.");
    }
    finish().catch(() => { if (active) setError("Unable to check admin access. Reconnect and try again."); });
    return () => { active = false; };
  }, [navigate]);
  return <main className="min-h-screen grid place-items-center bg-background p-6 text-foreground">
    {error ? <section><p role="alert">{error}</p><a className="underline" href="/admin/login">Return to sign in</a></section>
      : <p role="status">Checking admin access…</p>}
  </main>;
}

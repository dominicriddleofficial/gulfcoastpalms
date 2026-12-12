import { CheckedStaffId } from "@/contexts/CheckedStaffId";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  children: ReactNode;
  issuer: string;
  home: string;
  login: string;
  setup: boolean;
  offlinePath?: string;
  offline?: boolean;
}

interface Device { id: string; name: string }
interface AccountCheck { token: string; verified: boolean; elevated: boolean; devices: Device[] }
interface PendingDevice { id: string; qr: string; secret: string }

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <main className="min-h-screen grid place-items-center bg-background p-5 text-foreground">
    <section className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>{children}
    </section>
  </main>;
}

const button = "inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50";

function SignedIn({ session, children, issuer, home, setup, offlinePath, offline, login }: Props & { session: Session }) {
  const [check, setCheck] = useState<AccountCheck | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState<PendingDevice | null>(null);
  const [selected, setSelected] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const token = session.access_token;

  useEffect(() => {
    let active = true;
    setFailed(false);
    async function checkFactors() {
      const [level, factors] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);
      if (level.error || !level.data.currentLevel) throw new Error("unavailable");
      // The dedicated offline screen independently restricts records to its saved device snapshot.
      if (offline && factors.error && !navigator.onLine && (level.data.currentLevel === "aal2" || level.data.nextLevel === "aal1")) {
        if (active) setCheck({ token, elevated: level.data.currentLevel === "aal2", verified: level.data.nextLevel === "aal2", devices: [] });
        return;
      }
      if (factors.error) throw new Error("unavailable");
      if (!active) return;
      setCheck({
        token, elevated: level.data.currentLevel === "aal2",
        verified: factors.data.all.some(f => f.status === "verified"),
        devices: factors.data.totp.map(f => ({ id: f.id, name: f.friendly_name || "Authenticator" })),
      });
    }
    checkFactors().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token, refresh, offline]);

  async function start() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const result = await supabase.auth.mfa.enroll({ factorType: "totp", issuer });
      if (result.error) throw result.error;
      const { id, totp } = result.data;
      setPending({ id, qr: totp.qr_code, secret: totp.secret });
      setCode("");
    } catch {
      setNotice("The authenticator could not be added. Try again.");
    } finally { setBusy(false); }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    const factorId = pending?.id || selected || check?.devices[0]?.id;
    if (!factorId || busy || !/^\d{6}$/.test(code)) return;
    setBusy(true);
    setNotice("");
    try {
      const result = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (result.error) throw result.error;
      setPending(null);
      setCode("");
      setCheck(null);
      setRefresh(v => v + 1);
    } catch {
      setCode("");
      setNotice("Verification failed. Enter the current six-digit code from your authenticator.");
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) { setNotice("Sign-out failed. Try again."); setBusy(false); return; }
    window.location.replace(login.split("?")[0]);
  }
  // A stored upgrade from a different session must never unlock this one.
  if (failed) return <Panel title="Sign-in verification unavailable">
    <p>Reconnect to verify this session.</p><button className={button} onClick={() => { setCheck(null); setFailed(false); setRefresh(v => v + 1); }}>Try again</button>
    {offlinePath && !offline && <p><a className="underline" href={offlinePath}>Open offline mode</a></p>}
    <button className="underline" onClick={signOut}>Sign out</button>
    {notice && <p role="alert">{notice}</p>}
  </Panel>;
  if (check?.token !== token) return <Panel title="Checking sign-in"><p role="status">Verifying account security…</p></Panel>;
  if (!setup && (check.elevated || !check.verified)) {
    return <CheckedStaffId.Provider value={session.user.id}>{children}</CheckedStaffId.Provider>;
  }
  if (setup && check.verified && check.elevated) return <Panel title="Authenticator verified">
    <p>Your authenticator is verified for {issuer}.</p><a className={button} href={home}>Open dashboard</a>
  </Panel>;
  if (check.verified && !check.devices.length) return <Panel title="Another sign-in factor is required">
    <p>This account has a verified factor that this screen cannot challenge. Contact your administrator for recovery.</p>
    <button className="underline" onClick={signOut}>Sign out</button>{notice && <p role="alert">{notice}</p>}
  </Panel>;
  return <Panel title={check.verified ? "Verify your sign-in" : "Set up two-factor sign-in"}>
    {!pending && !check.verified ? <>
      <p>Add {issuer} to your authenticator, then confirm a six-digit code. Confirming signs out your other sessions.</p>
      <button className={button} disabled={busy} onClick={start}>Set up authenticator</button>
      <p><a className="underline" href={home}>Back to dashboard</a></p>
    </> : <>
      {pending && <>
        <p>Scan this QR code with your authenticator.</p>
        <img width="200" height="200" className="bg-white p-2" src={pending.qr} alt="Authenticator setup QR code" />
        <details><summary className="cursor-pointer underline">On this phone? Use the setup key</summary>
          <p className="mt-2">Add a time-based account in your authenticator and enter this key.</p>
          <code className="block break-all p-2 select-all">{pending.secret}</code>
        </details>
      </>}
      <form onSubmit={verify} className="space-y-4">
        {!pending && check.devices.length > 1 && <label className="block">Authenticator
          <select className="block border p-2" value={selected || check.devices[0].id} onChange={e => setSelected(e.target.value)}>
            {check.devices.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select></label>}
        <label className="block">Six-digit authenticator code
          <input className="mt-1 block w-full rounded border bg-background p-3" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g,""))} />
        </label>
        <button className={button} disabled={busy || code.length !== 6}>Verify code</button>
      </form>
      <button className="underline" disabled={busy} onClick={signOut}>Sign out</button>
    </>}
    {notice && <p role="alert">{notice}</p>}
  </Panel>;
}

export default function StaffSecurity(props: Props) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  if (window.self !== window.top) return <Panel title="Open the secure site">
    <a className={button} href={window.location.href} target="_blank" rel="noopener noreferrer">Open in a new tab</a>
  </Panel>;
  if (session === undefined) return <Panel title="Checking sign-in"><p role="status">Loading…</p></Panel>;
  if (!session && props.setup) return <Panel title="Set up two-factor sign-in"><p>Sign in to {props.issuer} to add your authenticator.</p><a className={button} href={props.login}>Sign in</a></Panel>;
  if (!session) return <>{props.children}</>;
  return <SignedIn key={session.user.id} {...props} session={session} />;
}

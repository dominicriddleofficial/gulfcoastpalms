import { useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import PlatformLayout from "@/components/platform/PlatformLayout";
import { usePlatformAuth, type PlatformAuthState } from "@/hooks/usePlatformAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  type LucideIcon, Palette, Hash, CreditCard, CheckCircle,
  AlertTriangle, Zap, Globe, Smartphone, Package, Plus, Trash2, Edit, Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { toast as sonnerToast } from "sonner";
import { format } from "date-fns";
import TeamMembersSection from "@/components/platform/settings/TeamMembersSection";
import CrewMembersSection from "@/components/platform/settings/CrewMembersSection";
import { CrewTrackingSection } from "@/components/platform/settings/CrewTrackingSection";
import DataExportSection from "@/components/platform/settings/DataExportSection";
import ReviewRequestTextSection from "@/components/platform/settings/ReviewRequestTextSection";
import TipsSection from "@/components/platform/settings/TipsSection";

export default function PlatformSettings() {
  const { userId, selectedBusinessId, businesses, isOwner } = usePlatformAuth();
  const { data: settings, isLoading: loading } = useQuery({
    queryKey: ["business-settings-summary", userId, selectedBusinessId],
    enabled: !!userId && !!selectedBusinessId,
    placeholderData: undefined,
    staleTime: 0,
    queryFn: async () => {
      if (!selectedBusinessId) return null;
      const { data, error } = await supabase
        .from("business_settings")
        .select("default_business_color, default_tax_rate, default_invoice_terms, default_quote_expiration_days, default_deposit_type, default_deposit_value")
        .eq("business_id", selectedBusinessId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const selectedBiz = businesses.find(b => b.id === selectedBusinessId);

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-xl font-bold text-foreground tracking-tight">Settings</h1>
          <p className="font-body text-xs text-muted-foreground">
            {selectedBiz ? selectedBiz.public_brand_name : "Platform"} configuration
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Business Settings */}
            {selectedBusinessId && settings && (
              <SettingsSection title="Business Settings" icon={Palette}>
                <div className="grid grid-cols-2 gap-3">
                  <SettingItem label="Brand Color" value={settings.default_business_color || "#22c55e"} />
                  <SettingItem label="Tax Rate" value={`${settings.default_tax_rate || 0}%`} />
                  <SettingItem label="Invoice Terms" value={settings.default_invoice_terms || "Due on receipt"} />
                  <SettingItem label="Quote Expiration" value={`${settings.default_quote_expiration_days || 30} days`} />
                  <SettingItem label="Deposit Type" value={settings.default_deposit_type || "percentage"} />
                  <SettingItem label="Deposit Value" value={`${settings.default_deposit_value || 50}${settings.default_deposit_type === "percentage" ? "%" : ""}`} />
                </div>
              </SettingsSection>
            )}

            {/* Saved Items */}
            {selectedBusinessId && (
              <SavedItemsSection businessId={selectedBusinessId} />
            )}

            {/* Numbering */}
            <NumberingSection businessId={selectedBusinessId} />

            <SettingsSection title="Account security" icon={Smartphone}>
              <a className="text-primary underline" href="/platform/security">Set up or check two-factor sign-in</a>
            </SettingsSection>

            {/* Notification Preferences */}
            <NotificationPreferencesSection />

            {/* Team Members (owner-only — handled inside the component) */}
            <TeamMembersSection />

            <CrewMembersSection businessId={selectedBusinessId} />

            {/* Crew Tracking */}
            <div id="crew-tracking">
              <CrewTrackingSection businessId={selectedBusinessId} />
            </div>

            {/* Data Export — owner only (self-gated inside the component) */}
            <DataExportSection />

            {/* Review Request Text — owner only (self-gated inside the component) */}
            <ReviewRequestTextSection />

            {/* Customer Tips — owner only (self-gated inside the component) */}
            <TipsSection />

            {/* Integrations */}
            <SettingsSection title="Integrations" icon={Zap}>
              <OnlinePaymentsConfig businessId={selectedBusinessId} businesses={businesses} />
              <div className="mt-3 pt-3 border-t border-border">
                <TapToPayReadiness businessId={selectedBusinessId} businesses={businesses} />
              </div>
            </SettingsSection>

            <JobberArchive key={selectedBusinessId ?? "all"} />

            {/* Business list for owner */}
            {isOwner && !selectedBusinessId && (
              <SettingsSection title="Businesses" icon={Globe}>
                <div className="space-y-2">
                  {businesses.map(b => (
                    <div key={b.id} className="bg-secondary/50 rounded-lg p-3 flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: b.default_business_color || "#22c55e" }} />
                      <div>
                        <p className="font-body text-sm font-medium text-foreground">{b.public_brand_name}</p>
                        <p className="font-body text-[10px] text-muted-foreground font-mono">{b.shortcode}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </SettingsSection>
            )}
          </div>
        )}
      </div>
    </PlatformLayout>
  );
}

function SettingsSection({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="platform-card rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-primary" />
        <h2 className="font-display text-sm font-semibold text-foreground">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function SettingItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-secondary/50 rounded-lg p-2.5">
      <p className="font-body text-[10px] text-muted-foreground">{label}</p>
      <p className="font-body text-sm text-foreground">{value}</p>
    </div>
  );
}

const NOTIFICATION_TYPES = [
  { type: "new_lead", label: "New leads", description: "When a new lead form is submitted" },
  { type: "quote_approved", label: "Quote approved", description: "When a customer approves a quote" },
  { type: "payment_received", label: "Payment received", description: "When an invoice is paid" },
  { type: "invoice_overdue", label: "Invoice overdue", description: "When an invoice passes its due date" },
  { type: "review_received", label: "New Google reviews", description: "When a new review is posted" },
];

function NotificationPreferencesSection() {
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [loadingPrefs, setLoadingPrefs] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) { setLoadingPrefs(false); return; }
      setUserId(uid);
      const { data } = await supabase
        .from("platform_notification_preferences")
        .select("notification_type, enabled")
        .eq("user_id", uid);
      const map: Record<string, boolean> = {};
      NOTIFICATION_TYPES.forEach(t => { map[t.type] = true; });
      data?.forEach((row) => { map[row.notification_type] = row.enabled; });
      setPrefs(map);
      setLoadingPrefs(false);
    })();
  }, []);

  const toggle = async (type: string, enabled: boolean) => {
    if (!userId) return;
    setPrefs(p => ({ ...p, [type]: enabled }));
    const { error } = await supabase
      .from("platform_notification_preferences")
      .upsert({ user_id: userId, notification_type: type, enabled, updated_at: new Date().toISOString() }, { onConflict: "user_id,notification_type" });
    if (error) {
      sonnerToast.error("Couldn't save preference");
      setPrefs(p => ({ ...p, [type]: !enabled }));
    }
  };

  return (
    <SettingsSection title="Notifications" icon={Bell}>
      {loadingPrefs ? (
        <div className="py-4 text-center">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      ) : (
        <div className="space-y-2">
          {NOTIFICATION_TYPES.map(t => (
            <div key={t.type} className="flex items-start justify-between gap-3 bg-secondary/50 rounded-lg p-3">
              <div className="min-w-0 flex-1">
                <p className="font-body text-sm text-foreground font-medium">{t.label}</p>
                <p className="font-body text-[11px] text-muted-foreground">{t.description}</p>
              </div>
              <Switch
                checked={prefs[t.type] ?? true}
                onCheckedChange={(v) => toggle(t.type, v)}
              />
            </div>
          ))}
        </div>
      )}
    </SettingsSection>
  );
}

function NumberingSection({ businessId }: { businessId: string | null }) {
  type Sequence = Pick<Tables<"numbering_sequences">, "id" | "record_type" | "prefix" | "next_number" | "padding_length">;
  const [sequences, setSequences] = useState<Sequence[]>([]);

  useEffect(() => {
    const fetch = async () => {
      let q = supabase.from("numbering_sequences").select("id, record_type, prefix, next_number, padding_length").order("record_type");
      if (businessId) q = q.eq("business_id", businessId);
      const { data } = await q;
      setSequences(data || []);
    };
    fetch();
  }, [businessId]);

  if (sequences.length === 0) return null;

  return (
    <SettingsSection title="Numbering Sequences" icon={Hash}>
      <div className="grid grid-cols-2 gap-2">
        {sequences.map(s => (
          <div key={s.id} className="bg-secondary/50 rounded-lg p-2.5">
            <p className="font-body text-[10px] text-muted-foreground capitalize">{s.record_type}</p>
            <p className="font-body text-sm text-foreground font-mono">
              {s.prefix}-{String(s.next_number).padStart(s.padding_length || 6, "0")}
            </p>
          </div>
        ))}
      </div>
    </SettingsSection>
  );
}

// The archive reads local records only. Opening Settings never contacts Jobber
// or scans import history; diagnostics have no business column and stay owner-only.
function JobberArchive() {
  const { userId, isOwner, selectedBusinessId, offlineMode } = usePlatformAuth();
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["jobber-archive", userId, selectedBusinessId, isOwner],
    enabled: open && !!userId && !offlineMode && (isOwner || !!selectedBusinessId),
    placeholderData: undefined,
    queryFn: async () => {
      const count = async (table: "jobber_clients" | "jobber_jobs" | "jobber_properties") => {
        const query = supabase.from(table).select("id", { count: "exact", head: true });
        const result = await (selectedBusinessId ? query.eq("business_id", selectedBusinessId) : query);
        return result.count ?? "—";
      };
      const [clients, jobs, properties, logs] = await Promise.all([
        count("jobber_clients"), count("jobber_jobs"), count("jobber_properties"),
        isOwner ? supabase.from("sync_logs")
          .select("id, sync_type, started_at, status, records_synced, error_message")
          .order("started_at", { ascending: false }).limit(20) : null,
      ]);
      return { clients, jobs, properties, logs };
    },
  });

  return (
    <details className="platform-card rounded-xl p-5 font-body text-xs" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-display text-sm font-semibold">Jobber import history</summary>
      <p className="mt-3 text-muted-foreground">Imported records remain available. Automatic updates are off.</p>
      {isLoading && <p role="status">Loading import history…</p>}
      {isError && <p role="alert">Could not load import history.</p>}
      {data && <p className="mt-3">Clients {data.clients} · Jobs {data.jobs} · Properties {data.properties}</p>}
      {isOwner && data?.logs && (
        <div className="mt-4 space-y-2">
          <h3 className="font-semibold">Recent imports across all businesses</h3>
          {data.logs.error && <p role="alert">Could not load the import log.</p>}
          {data.logs.data?.length === 0 && <p>No imports recorded.</p>}
          {data.logs.data?.map(log => (
            <div key={log.id} className="rounded-lg bg-secondary/50 p-3">
              <p>{format(new Date(log.started_at), "MMM d, yyyy · h:mm a")} · {log.sync_type} · {log.status} · {log.records_synced ?? "—"} records</p>
              {log.error_message && <p className="mt-1 text-destructive">{log.error_message}</p>}
            </div>
          ))}
        </div>
      )}
    </details>
  );
}

type BusinessScope = { businessId: string | null; businesses: PlatformAuthState["businesses"] };

function OnlinePaymentsConfig({ businessId, businesses }: BusinessScope) {
  type Account = Pick<Tables<"payment_provider_accounts">, "id" | "business_id" | "display_name" | "provider_type" | "active" | "online_payments_enabled"> &
    { businesses: { public_brand_name: string; shortcode: string } | null };
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("payment_provider_accounts").select("id, business_id, display_name, provider_type, active, online_payments_enabled, businesses(public_brand_name, shortcode)");
    if (businessId) q = q.eq("business_id", businessId);
    const { data } = await q;
    setAccounts(data || []);
    setLoading(false);
  }, [businessId]);

  useEffect(() => { void loadAccounts(); }, [loadAccounts]);

  const togglePayments = async (accountId: string, field: "online_payments_enabled" | "active", current: boolean) => {
    setSaving(true);
    const updates = { [field]: !current } as Database["public"]["Tables"]["payment_provider_accounts"]["Update"];
    const { error } = await supabase
      .from("payment_provider_accounts")
      .update(updates)
      .eq("id", accountId);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Updated", description: `Payment setting updated.` });
      loadAccounts();
    }
    setSaving(false);
  };

  const createAccount = async (bizId: string) => {
    setSaving(true);
    const biz = businesses.find(b => b.id === bizId);
    const { error } = await supabase.from("payment_provider_accounts").insert({
      business_id: bizId,
      provider_type: "stripe",
      display_name: `${biz?.public_brand_name || "Business"} Stripe`,
      online_payments_enabled: true,
      active: true,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Created", description: "Payment account configured." });
      loadAccounts();
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-2">
        <CreditCard className="w-4 h-4 text-primary" />
        <span className="font-body text-sm text-foreground">Online Payments</span>
        <span className="ml-auto text-[10px] font-body text-muted-foreground">Loading...</span>
      </div>
    );
  }

  const configuredBizIds = accounts.map(a => a.business_id);
  const unconfigured = (businessId ? businesses.filter(b => b.id === businessId) : businesses)
    .filter(b => !configuredBizIds.includes(b.id));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <CreditCard className="w-4 h-4 text-primary" />
        <span className="font-body text-sm font-medium text-foreground">Online Payments</span>
        {accounts.length > 0 && (
          <span className="ml-auto text-[10px] font-body px-2 py-0.5 rounded-full bg-primary/15 text-primary">
            {accounts.filter(a => a.active && a.online_payments_enabled).length} active
          </span>
        )}
      </div>

      {accounts.map(acc => (
        <div key={acc.id} className="bg-secondary/50 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-body text-sm font-medium text-foreground">
                {acc.businesses?.public_brand_name || acc.display_name}
              </p>
              <p className="font-body text-[10px] text-muted-foreground font-mono uppercase">
                {acc.businesses?.shortcode || "—"} · {acc.provider_type}
              </p>
            </div>
            <div className={cn(
              "w-2.5 h-2.5 rounded-full",
              acc.active && acc.online_payments_enabled ? "bg-primary" : "bg-muted-foreground/40"
            )} />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={acc.online_payments_enabled ? "default" : "outline"}
              className="h-7 text-[11px] flex-1"
              disabled={saving}
              onClick={() => togglePayments(acc.id, "online_payments_enabled", acc.online_payments_enabled)}
            >
              {acc.online_payments_enabled ? "Checkout Enabled" : "Enable Checkout"}
            </Button>
            <Button
              size="sm"
              variant={acc.active ? "secondary" : "destructive"}
              className="h-7 text-[11px]"
              disabled={saving}
              onClick={() => togglePayments(acc.id, "active", acc.active)}
            >
              {acc.active ? "Active" : "Disabled"}
            </Button>
          </div>
        </div>
      ))}

      {unconfigured.map(biz => (
        <div key={biz.id} className="bg-secondary/30 rounded-lg p-3 flex items-center justify-between border border-dashed border-border">
          <div>
            <p className="font-body text-sm text-foreground">{biz.public_brand_name}</p>
            <p className="font-body text-[10px] text-muted-foreground">No payment account configured</p>
          </div>
          <Button
            size="sm"
            className="h-7 text-[11px]"
            disabled={saving}
            onClick={() => createAccount(biz.id)}
          >
            Configure
          </Button>
        </div>
      ))}

      {accounts.length === 0 && unconfigured.length === 0 && (
        <p className="font-body text-[11px] text-muted-foreground text-center py-2">
          Select a business to configure payments.
        </p>
      )}
    </div>
  );
}

function TapToPayReadiness({ businessId, businesses }: BusinessScope) {
  type Transaction = Pick<Tables<"tap_to_pay_transactions">, "id" | "amount" | "status">;
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      let tq = supabase.from("tap_to_pay_transactions").select("id, amount, status").order("created_at", { ascending: false }).limit(5);
      if (businessId) tq = tq.eq("business_id", businessId);
      const { data: t } = await tq;
      setTransactions(t || []);
      setLoading(false);
    };
    load();
  }, [businessId]);

  const targetBizzes = businessId ? businesses.filter(b => b.id === businessId) : businesses;

  const readinessItems = [
    { label: "Stripe Online Checkout", status: "ready" as const },
    { label: "Stripe Webhook Reconciliation", status: "ready" as const },
    { label: "Payment Records / Invoice Reconciliation", status: "ready" as const },
    { label: "Stripe Terminal Backend Schema", status: "ready" as const },
    { label: "Connection Token Endpoint", status: "ready" as const },
    { label: "PaymentIntent Server Flow (In-Person)", status: "ready" as const },
    { label: "Business-Aware Payment Routing", status: "ready" as const },
    { label: "Mobile / Native Client Layer", status: "pending" as const },
    { label: "iPhone Tap to Pay Entitlement", status: "pending" as const },
    { label: "Android Tap to Pay", status: "pending" as const },
    { label: "Staff-Facing Tap to Pay UX", status: "pending" as const },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <Smartphone className="w-4 h-4 text-primary" />
        <span className="font-body text-sm font-medium text-foreground">Tap to Pay</span>
        <span className="ml-auto text-[10px] font-body px-2 py-0.5 rounded-full bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/20">
          Setup Pending
        </span>
      </div>

      <p className="font-body text-[11px] text-muted-foreground leading-snug">
        Backend endpoints are ready. A native mobile app (iOS/Android) is required to complete Tap to Pay setup.
      </p>

      {/* Per-business readiness */}
      {targetBizzes.map(biz => (
        <div key={biz.id} className="bg-secondary/50 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: biz.default_business_color || "#22c55e" }} />
            <p className="font-body text-xs font-medium text-foreground">{biz.public_brand_name}</p>
            <span className="ml-auto font-body text-[10px] text-[#f59e0b]">Mobile Setup Required</span>
          </div>
        </div>
      ))}

      {/* Readiness checklist */}
      <div className="space-y-1">
        <p className="font-body text-[10px] font-semibold text-foreground uppercase tracking-wider mb-1">Readiness Checklist</p>
        {readinessItems.map(item => (
          <div key={item.label} className="flex items-center gap-2 py-0.5">
            {item.status === "ready" ? (
              <CheckCircle className="w-3 h-3 text-[#22c55e] shrink-0" />
            ) : (
              <AlertTriangle className="w-3 h-3 text-[#f59e0b] shrink-0" />
            )}
            <span className="font-body text-[11px] text-foreground">{item.label}</span>
            <span className={cn(
              "ml-auto font-body text-[10px]",
              item.status === "ready" ? "text-[#22c55e]" : "text-[#f59e0b]"
            )}>
              {item.status === "ready" ? "Ready" : "Pending"}
            </span>
          </div>
        ))}
      </div>

      {/* Recent transactions */}
      {transactions.length > 0 && (
        <div className="mt-2 pt-2 border-t border-border">
          <p className="font-body text-[10px] font-semibold text-foreground uppercase tracking-wider mb-1">Recent Tap to Pay Transactions</p>
          {transactions.map(t => (
            <div key={t.id} className="flex items-center justify-between py-1">
              <span className="font-body text-[11px] text-foreground">${Number(t.amount).toLocaleString()}</span>
              <span className={cn(
                "font-body text-[10px] px-1.5 py-0.5 rounded-full",
                t.status === "completed" ? "bg-[#22c55e]/15 text-[#22c55e]" :
                t.status === "failed" ? "bg-destructive/15 text-destructive" :
                "bg-muted text-muted-foreground"
              )}>{t.status}</span>
            </div>
          ))}
        </div>
      )}

      {loading && <p className="font-body text-[10px] text-muted-foreground text-center py-2">Loading...</p>}
    </div>
  );
}

/* ─── Saved Items Section ─── */
const GCP_DEFAULTS = [
  { name: "Palm Tree Trimming", default_price: 0 },
  { name: "Palm Tree Removal", default_price: 0 },
  { name: "Trunk Skinning", default_price: 0 },
  { name: "Diamond Cut", default_price: 0 },
  { name: "Haul Away / Debris Removal", default_price: 0 },
  { name: "Landscaping", default_price: 0 },
];

const PPS_DEFAULTS = [
  { name: "Garage Floor Coating — Flake", default_price: 0 },
  { name: "Garage Floor Coating — Metallic", default_price: 0 },
  { name: "Exterior House Wash", default_price: 0 },
  { name: "Pressure Washing", default_price: 0 },
  { name: "Roof Soft Wash", default_price: 0 },
  { name: "Junk Removal", default_price: 0 },
];

function SavedItemsSection({ businessId }: { businessId: string }) {
  const [items, setItems] = useState<Array<{ id: string; name: string; default_price: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");

  const fetchItems = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("platform_saved_items")
      .select("id, name, default_price")
      .eq("business_id", businessId)
      .order("name");
    
    if (data && data.length === 0) {
      // Auto-seed defaults
      const { data: biz } = await supabase
        .from("businesses")
        .select("shortcode")
        .eq("id", businessId)
        .single();
      const defaults = biz?.shortcode === "pps" ? PPS_DEFAULTS : GCP_DEFAULTS;
      const { data: seeded } = await supabase
        .from("platform_saved_items")
        .insert(defaults.map(d => ({ ...d, business_id: businessId })))
        .select("id, name, default_price");
      setItems(seeded || []);
    } else {
      setItems(data || []);
    }
    setLoading(false);
  }, [businessId]);

  useEffect(() => { void fetchItems(); }, [fetchItems]);

  const addItem = async () => {
    if (!newName.trim()) return;
    await supabase.from("platform_saved_items").insert({
      business_id: businessId,
      name: newName.trim(),
      default_price: Number(newPrice) || 0,
    });
    setNewName("");
    setNewPrice("");
    fetchItems();
    sonnerToast.success("Item added");
  };

  const deleteItem = async (id: string) => {
    await supabase.from("platform_saved_items").delete().eq("id", id);
    fetchItems();
    sonnerToast.success("Item deleted");
  };

  const saveEdit = async (id: string) => {
    await supabase.from("platform_saved_items").update({
      name: editName.trim(),
      default_price: Number(editPrice) || 0,
    }).eq("id", id);
    setEditing(null);
    fetchItems();
    sonnerToast.success("Item updated");
  };

  return (
    <SettingsSection title="Saved Line Items" icon={Package}>
      {loading ? (
        <p className="font-body text-xs text-muted-foreground py-4 text-center">Loading…</p>
      ) : (
        <div className="space-y-2">
          {items.map(item => (
            <div key={item.id} className="bg-secondary/50 rounded-lg p-2.5 flex items-center gap-2">
              {editing === item.id ? (
                <>
                  <Input value={editName} onChange={e => setEditName(e.target.value)}
                    className="flex-1 h-7 text-xs bg-card border-border" />
                  <Input type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)}
                    className="w-20 h-7 text-xs text-right bg-card border-border" placeholder="$0" />
                  <Button size="sm" className="h-7 text-[10px]" onClick={() => saveEdit(item.id)}>Save</Button>
                  <Button size="sm" variant="ghost" className="h-7 text-[10px]" onClick={() => setEditing(null)}>✕</Button>
                </>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-sm text-foreground truncate">{item.name}</p>
                  </div>
                  <span className="font-body text-xs text-muted-foreground shrink-0">
                    {item.default_price > 0 ? `$${item.default_price}` : "Varies"}
                  </span>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
                    onClick={() => { setEditing(item.id); setEditName(item.name); setEditPrice(String(item.default_price)); }}>
                    <Edit className="w-3 h-3" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteItem(item.id)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </>
              )}
            </div>
          ))}

          {/* Add new */}
          <div className="flex gap-2 pt-2 border-t border-border">
            <Input value={newName} onChange={e => setNewName(e.target.value)}
              placeholder="New item name" className="flex-1 h-8 text-xs bg-card border-border" />
            <Input type="number" value={newPrice} onChange={e => setNewPrice(e.target.value)}
              placeholder="$0" className="w-20 h-8 text-xs text-right bg-card border-border" />
            <Button size="sm" className="h-8 text-xs" onClick={addItem} disabled={!newName.trim()}>
              <Plus className="w-3 h-3 mr-1" /> Add
            </Button>
          </div>
        </div>
      )}
    </SettingsSection>
  );
}

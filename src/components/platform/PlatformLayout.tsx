import "@/styles/platform.css";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useSessionTimeout } from "@/hooks/useSessionTimeout";
import BusinessSwitcher from "./BusinessSwitcher";
import QuickActionFAB from "./QuickActionFAB";
import UniversalSearch from "./UniversalSearch";
import PlatformBottomNav from "./PlatformBottomNav";
import NotificationPanel from "./NotificationPanel";
import InstallPrompt from "./InstallPrompt";
import OutageBanner from "./OutageBanner";
import OfflineModeBanner from "./OfflineModeBanner";
import { setMirrorContext } from "@/lib/offlineMirror";
import { runOfflineMirrorPrefetch } from "@/lib/offlineMirrorPrefetch";
import { Button } from "@/components/ui/button";
import { prefetchRoute, prefetchAllPlatformRoutes } from "@/lib/route-prefetch";
import { platformCustomersKey, fetchPlatformCustomersList } from "@/hooks/usePlatformCustomersList";
import { platformInvoicesKey, fetchPlatformInvoices } from "@/hooks/usePlatformInvoices";
import { platformJobsListKey, fetchPlatformJobsList } from "@/hooks/usePlatformJobsList";
import { platformQuotesKey, fetchPlatformQuotes } from "@/hooks/usePlatformQuotes";
import { dashboardScheduledJobsKey, fetchDashboardScheduledJobs } from "@/hooks/useDashboardScheduledJobs";
import {
  LayoutDashboard, Users, FileText, Briefcase, CalendarDays, Receipt,
  CreditCard, MessageSquare, ClipboardList, Settings, LogOut, Menu, X,
  TrendingUp, Target, ChevronRight, UserPlus, FileCheck2, Upload as UploadIcon,
  GraduationCap, BookOpen, ShieldCheck, FileSpreadsheet, Files,
  ClipboardCheck, Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { WorkspaceThemeProvider, getWorkspaceThemeFromBusiness, workspaceThemeVars } from "@/contexts/WorkspaceThemeContext";

function PlatformAuraBackground() {
  return (
    <div className="platform-atmosphere" aria-hidden="true">
      <div className="platform-aurora platform-aurora-primary" />
      <div className="platform-aurora platform-aurora-secondary" />
      <div className="platform-fade" />
      <div className="platform-grid" />
    </div>
  );
}

interface NavItem {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
  external?: boolean;
}
interface NavSubgroup {
  label?: string;
  items: NavItem[];
}
interface NavSection {
  label: string;
  items?: NavItem[];
  subgroups?: NavSubgroup[];
}

const buildNavSections = (
  shortcode: string | undefined,
  hideAnalytics: boolean,
  hideTeamMembers: boolean,
  isOwner: boolean,
): NavSection[] => [
  {
    label: "Core",
    items: [
      { label: "Dashboard", path: "/platform", icon: LayoutDashboard },
      { label: "Leads", path: "/platform/leads", icon: Target },
      { label: "Customers", path: "/platform/customers", icon: Users },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Quotes", path: "/platform/quotes", icon: FileText },
      { label: "Jobs", path: "/platform/jobs", icon: Briefcase },
      { label: "Schedule", path: "/platform/schedule", icon: CalendarDays },
    ],
  },
  {
    label: "Finance",
    items: [
      { label: "Invoices", path: "/platform/invoices", icon: Receipt },
      { label: "Payments", path: "/platform/payments", icon: CreditCard },
      ...(isOwner
        ? [{ label: "Books", path: "/platform/finance", icon: Wallet } as NavItem]
        : []),
    ],
  },
  {
    label: "More",
    subgroups: [
      {
        items: [
          ...(hideAnalytics
            ? []
            : [{ label: "Analytics", path: "/platform/analytics", icon: TrendingUp } as NavItem]),
          { label: "Comms", path: "/platform/communications", icon: MessageSquare },
          { label: "Tasks", path: "/platform/tasks", icon: ClipboardList },
          ...(shortcode === "PPS"
            ? [{ label: "Job Checklists", path: "/platform/job-checklists", icon: ClipboardCheck } as NavItem]
            : []),
          ...(hideTeamMembers
            ? []
            : [{ label: "Team Members", path: "/platform/team", icon: UserPlus } as NavItem]),
          { label: "Settings", path: "/platform/settings", icon: Settings },
        ],
      },
      {
        label: "Team & HR",
        items: [
          { label: "Applicants", path: "/platform/applicants", icon: UserPlus },
          { label: "SOP Acknowledgements", path: "/admin/sop-acknowledgments", icon: FileCheck2, external: true },
          { label: "Uploads", path: "/admin/uploads", icon: UploadIcon, external: true },
          { label: "Job Listings", path: "/careers/gulf-coast-palms", icon: GraduationCap, external: true },
          { label: "Team SOPs", path: "/employee/gulf-coast-palms/sop/team-leader", icon: BookOpen, external: true },
        ],
      },
      {
        label: "Documents",
        items: [
          { label: "Insurance", path: "/platform/documents/insurance", icon: ShieldCheck },
          { label: "Tax Info", path: "/platform/documents/tax", icon: FileSpreadsheet },
          { label: "Forms", path: "/platform/documents/forms", icon: Files },
        ],
      },
    ],
  },
];

function flattenNavItems(sections: NavSection[]): NavItem[] {
  const out: NavItem[] = [];
  for (const s of sections) {
    if (s.items) out.push(...s.items);
    if (s.subgroups) for (const g of s.subgroups) out.push(...g.items);
  }
  return out;
}

interface Props {
  children: React.ReactNode;
}

function SidebarBizLogo({ business }: { business: { id: string; shortcode: string; public_brand_name: string; logo_url: string | null; default_business_color?: string } | undefined }) {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!business) return;
    // Try logo_url from businesses table first
    if (business.logo_url) {
      setLogoUrl(business.logo_url);
      return;
    }
    // Fallback: query business_brand_assets
    supabase
      .from("business_brand_assets")
      .select("file_url")
      .eq("business_id", business.id)
      .eq("asset_type", "logo")
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) setLogoUrl(data[0].file_url);
      });
  }, [business?.id, business?.logo_url]);

  if (!business) return null;

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={business.public_brand_name}
        className="w-7 h-7 rounded-md object-contain"
        onError={() => setLogoUrl(null)}
      />
    );
  }

  const color = getWorkspaceThemeFromBusiness(business).accentHex;
  return (
    <div
      className="w-7 h-7 rounded-md flex items-center justify-center border"
      style={{ backgroundColor: color + "15", color, borderColor: color + "25" }}
    >
      <span className="font-display text-[9px] font-bold tracking-tight">
        {business.shortcode}
      </span>
    </div>
  );
}

export default function PlatformLayout({ children }: Props) {
  const auth = usePlatformAuth();
  const { isOwner: roleIsOwner, role } = useUserRole();
  useSessionTimeout();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [passwordCheck, setPasswordCheck] = useState<{ userId: string; ready: boolean; failed: boolean } | null>(null);
  const [passwordRetry, setPasswordRetry] = useState(0);
  const location = useLocation();
  const autoSyncTriggered = useRef(false);

  const selectedBiz = auth.businesses.find(b => b.id === auth.selectedBusinessId);
  const contextLabel = selectedBiz ? selectedBiz.public_brand_name : "All Businesses";
  const hideAnalytics = !!role && role !== "owner";
  const hideTeamMembers = !roleIsOwner;
  const navSections = buildNavSections(selectedBiz?.shortcode, hideAnalytics, hideTeamMembers, roleIsOwner);

  // Once the platform shell is up, idle-prefetch every other platform route
  // chunk so subsequent tab taps are instant.
  useEffect(() => {
    if (auth.loading) return;
    prefetchAllPlatformRoutes();
  }, [auth.loading]);

  // Keep the offline mirror in sync with the currently signed-in user so
  // the passive queryCache subscriber knows whose data it is writing.
  // Purely additive — never touches auth state.
  useEffect(() => {
    if (auth.userId) {
      setMirrorContext({ userId: auth.userId, isOwner: auth.isOwner });
    } else {
      setMirrorContext(null);
    }
  }, [auth.userId, auth.isOwner]);

  // Proactively refresh the offline mirror (jobs -30d..+90d + customers)
  // whenever the app opens or the tab regains focus. Throttled to 15 min
  // inside runOfflineMirrorPrefetch, so this is cheap to call.
  useEffect(() => {
    if (auth.loading || !auth.userId || !auth.selectedBusinessId) return;
    const bizId = auth.selectedBusinessId;
    void runOfflineMirrorPrefetch(bizId);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void runOfflineMirrorPrefetch(bizId);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [auth.loading, auth.userId, auth.selectedBusinessId]);

  // First-mount data prefetch (after auth + business selected) — warms the
  // three highest-value lists in parallel so the next tab visit is instant.
  const dataPrefetchTriggered = useRef<string | null>(null);
  useEffect(() => {
    if (auth.loading) return;
    const bizId = auth.selectedBusinessId;
    if (!bizId) return;
    if (dataPrefetchTriggered.current === bizId) return;
    dataPrefetchTriggered.current = bizId;
    // Defer the prefetch until the browser is idle (or 1.5s after auth
    // resolves, whichever comes first) so it doesn't contend with the
    // current page's own queries during first paint on slow networks.
    const runPrefetch = () => {
      // Fire-and-forget; failures are silent so the shell never blocks.
      void Promise.all([
        queryClient.prefetchQuery({
          queryKey: dashboardScheduledJobsKey(bizId),
          queryFn: () => fetchDashboardScheduledJobs({ businessId: bizId }),
        }),
        queryClient.prefetchQuery({
          queryKey: platformInvoicesKey(bizId),
          queryFn: () => fetchPlatformInvoices(bizId),
        }),
        queryClient.prefetchQuery({
          queryKey: platformCustomersKey(bizId),
          queryFn: () => fetchPlatformCustomersList(bizId),
        }),
      ]);
    };

    const ric = (window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    }).requestIdleCallback;
    const cic = (window as unknown as {
      cancelIdleCallback?: (handle: number) => void;
    }).cancelIdleCallback;

    let idleHandle: number | null = null;
    let timeoutHandle: number | null = null;
    if (typeof ric === "function") {
      idleHandle = ric(runPrefetch, { timeout: 1500 });
    } else {
      timeoutHandle = window.setTimeout(runPrefetch, 1500);
    }

    return () => {
      if (idleHandle !== null && typeof cic === "function") cic(idleHandle);
      if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
    };
  }, [auth.loading, auth.selectedBusinessId, queryClient]);

  // Hover/focus prefetch for the heavy tabs so a hover-then-click is warm.
  const prefetchNavData = (path: string) => {
    const bizId = auth.selectedBusinessId;
    if (!bizId) return;
    switch (path) {
      case "/platform/customers":
        void queryClient.prefetchQuery({
          queryKey: platformCustomersKey(bizId),
          queryFn: () => fetchPlatformCustomersList(bizId),
        });
        break;
      case "/platform/jobs":
        void queryClient.prefetchQuery({
          queryKey: platformJobsListKey(bizId),
          queryFn: () => fetchPlatformJobsList(bizId),
        });
        break;
      case "/platform/invoices":
        void queryClient.prefetchQuery({
          queryKey: platformInvoicesKey(bizId),
          queryFn: () => fetchPlatformInvoices(bizId),
        });
        break;
      case "/platform/quotes":
        void queryClient.prefetchQuery({
          queryKey: platformQuotesKey(bizId, "all"),
          queryFn: () => fetchPlatformQuotes(bizId, "all"),
        });
        break;
    }
  };

  // Fail closed before rendering privileged children; cached read-only outage mode remains available.
  useEffect(() => {
    if (!auth.userId || auth.offlineMode || location.pathname === "/platform/change-password") return;
    let cancelled = false;
    setPasswordCheck(null);
    const timer = window.setTimeout(() => { if (!cancelled) setPasswordCheck({ userId: auth.userId ?? "", ready: false, failed: true }); }, 8000);
    (async () => {
      try {
        const { data, error } = await supabase.from("platform_user_profiles").select("must_change_password").eq("user_id", auth.userId).maybeSingle();
        if (cancelled) return;
        if (error) throw error;
        if (data?.must_change_password) {
          navigate("/platform/change-password", { replace: true });
          setPasswordCheck({userId: auth.userId ?? "", ready: false, failed: false});
        } else setPasswordCheck({userId: auth.userId ?? "", ready: true, failed: false});
      } catch { if (!cancelled) setPasswordCheck({userId: auth.userId ?? "", ready:false, failed:true}); }
      finally { window.clearTimeout(timer); }
    })();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [auth.userId, auth.offlineMode, location.pathname, navigate, passwordRetry]);

  const currentPage = flattenNavItems(navSections).find(i =>
    i.path === location.pathname ||
    (i.path !== "/platform" && location.pathname.startsWith(i.path + "/")),
  );
  const pageTitle = location.pathname === "/platform/arborist-quotes" ? "Arborist Quotes" : currentPage?.label || "Platform";

  // Auto-sync Jobber if last sync > 30 minutes ago
  // Reset auto-sync flag when workspace changes — otherwise PPS gets stale Jobber data
  // after switching from GCP (the sync only fires once per session without this).
  useEffect(() => {
    autoSyncTriggered.current = false;
  }, [auth.selectedBusinessId]);

  useEffect(() => {
    if (autoSyncTriggered.current || auth.loading || auth.offlineMode || !auth.selectedBusinessId || passwordCheck?.userId !== auth.userId || !passwordCheck.ready) return;
    autoSyncTriggered.current = true;

    (async () => {
      try {
        const { data: connection } = await supabase.functions.invoke(`jobber-oauth?action=status&business_id=${encodeURIComponent(auth.selectedBusinessId ?? "")}`);
        if (!connection?.connected) return; // No Jobber connection

        const { data: lastSync } = await supabase.from("sync_logs")
          .select("completed_at")
          .eq("status", "success")
          .order("started_at", { ascending: false })
          .limit(1);

        const lastSyncTime = lastSync?.[0]?.completed_at ? new Date(lastSync[0].completed_at) : null;
        const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

        if (!lastSyncTime || lastSyncTime < thirtyMinutesAgo) {
          supabase.functions.invoke("jobber-sync", {
            body: { businessId: auth.selectedBusinessId },
          }).catch((err) => {
            if (import.meta.env.DEV) console.error("[AutoSync] failed:", err);
          });
        }
      } catch (e) {
        if (import.meta.env.DEV) console.error("[AutoSync] Check failed:", e);
      }
    })();
  }, [auth.loading, auth.offlineMode, auth.selectedBusinessId, auth.userId, passwordCheck]);

  // No screen-blocking auth gate: always render the real shell immediately.
  // Individual tiles / route content have their own React Query + Suspense
  // skeletons; auth resolves in the background. `selectedBiz` and
  // `auth.businesses` are already guarded with optional chaining / empty
  // fallbacks below, so a brief empty-auth first paint renders safely.

  const workspaceTheme = getWorkspaceThemeFromBusiness(selectedBiz);
  if (!auth.offlineMode && location.pathname !== "/platform/change-password" && (!auth.userId || passwordCheck?.userId !== auth.userId || !passwordCheck.ready)) {
    return <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6"><div className="space-y-4 max-w-sm">
      <p role="status">{passwordCheck?.failed ? "We could not verify your account requirements. Retry the connection." : "Checking account requirements…"}</p>
      {passwordCheck?.failed && <Button onClick={() => setPasswordRetry(value => value + 1)}>Retry connection</Button>}
    </div></div>;
  }


  return (
    <WorkspaceThemeProvider shortcode={workspaceTheme.shortcode}>
    <div className="ops-theme platform-shell min-h-screen bg-background flex relative" style={workspaceThemeVars(workspaceTheme)}>
      <PlatformAuraBackground />

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "platform-sidebar fixed inset-y-0 left-0 z-50 w-[240px] border-r border-border flex flex-col transition-transform duration-200 lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:z-30",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {/* Brand header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                <span className="text-primary font-display text-xs font-bold tracking-tight">{selectedBiz?.shortcode || "GCP"}</span>
              </div>
              <div>
                <h2 className="font-display text-[13px] font-semibold text-foreground leading-tight tracking-tight">Command Center</h2>
                <p className="font-body text-[10px] text-muted-foreground tracking-wide">OPERATIONS WORKSPACE</p>
              </div>
            </div>
            <button aria-label="Close navigation" className="lg:hidden p-2 text-muted-foreground hover:text-foreground transition-colors" onClick={() => setSidebarOpen(false)}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <BusinessSwitcher
            businesses={auth.businesses}
            selectedBusinessId={auth.selectedBusinessId}
            onSelect={auth.setSelectedBusinessId}
            isOwner={auth.isOwner}
          />
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
          {navSections.map(section => {
            const renderItem = (item: NavItem) => {
              const isActive =
                location.pathname === item.path ||
                (item.path === "/platform/quotes" && location.pathname === "/platform/arborist-quotes") ||
                (item.path !== "/platform" && location.pathname.startsWith(item.path + "/"));
              const className = cn(
                "platform-nav-item group flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-lg font-body text-[13px] font-medium transition-all duration-150",
                isActive
                  ? "platform-nav-active text-primary"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              );
              const inner = (
                <>
                  <item.icon className={cn(
                    "w-[18px] h-[18px] transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"
                  )} />
                  <span className="flex-1">{item.label}</span>
                  {isActive && <ChevronRight className="w-3 h-3 text-primary/40" />}
                </>
              );
              if (item.external) {
                return (
                  <a
                    key={item.path}
                    href={item.path}
                    onClick={() => setSidebarOpen(false)}
                    className={className}
                  >
                    {inner}
                  </a>
                );
              }
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setSidebarOpen(false)}
                  onMouseEnter={() => { prefetchRoute(item.path); prefetchNavData(item.path); }}
                  onFocus={() => { prefetchRoute(item.path); prefetchNavData(item.path); }}
                  className={className}
                >
                  {inner}
                </Link>
              );
            };

            return (
              <div key={section.label}>
                <p className="px-3 mb-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {section.label}
                </p>
                {section.items && (
                  <div className="space-y-0.5">
                    {section.items.map(renderItem)}
                  </div>
                )}
                {section.subgroups && (
                  <div className="space-y-3">
                    {section.subgroups.map((sg, idx) => (
                      <div key={sg.label || `sg-${idx}`}>
                        {sg.label && (
                          <p className="px-3 mt-2 mb-1 font-display text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                            {sg.label}
                          </p>
                        )}
                        <div className="space-y-0.5">
                          {sg.items.map(renderItem)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="p-3 border-t border-border">
          <div className="flex items-center gap-2 px-2 mb-2">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-primary font-display text-[10px] font-bold">
                {auth.userEmail.charAt(0).toUpperCase()}
              </span>
            </div>
            <p className="font-body text-[11px] text-muted-foreground truncate flex-1">{auth.userEmail}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start font-body text-muted-foreground text-xs hover:text-destructive hover:bg-destructive/5 transition-colors"
            onClick={auth.signOut}
          >
            <LogOut className="w-3.5 h-3.5 mr-2" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="platform-topbar border-b border-border px-4 md:px-7 flex items-center gap-3 sticky top-0 z-30">
          <button aria-label="Open navigation" onClick={() => setSidebarOpen(true)} className="platform-menu-button text-muted-foreground hover:text-primary lg:hidden transition-colors">
            <Menu className="w-5 h-5" />
          </button>
          
          {/* Page context with business logo */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 md:flex-none">
            {selectedBiz && <SidebarBizLogo business={selectedBiz} />}
            <span className="font-display text-[14px] font-semibold text-foreground tracking-tight truncate">{pageTitle}</span>
            <span className="hidden md:inline text-muted-foreground/50">/</span>
            <span className="hidden md:inline font-body text-[12px] text-muted-foreground truncate">{contextLabel}</span>
          </div>

          <div className="ml-auto flex shrink-0 justify-end md:flex-1 md:justify-center">
            <UniversalSearch businessId={auth.selectedBusinessId} />
          </div>
          <NotificationPanel />
        </header>
        <OutageBanner />
        <OfflineModeBanner />

        <main className="platform-main flex-1 p-4 md:p-7 max-w-7xl mx-auto w-full">{children}</main>

        {/* Mobile bottom navigation */}
        <PlatformBottomNav businessId={auth.selectedBusinessId} onSignOut={auth.signOut} workspaceShortcode={selectedBiz?.shortcode} />
      </div>

      {/* Quick Action FAB */}
      <QuickActionFAB />

      {/* PWA install banner (mobile only, /platform scope) */}
      <InstallPrompt />
    </div>
    </WorkspaceThemeProvider>
  );
}

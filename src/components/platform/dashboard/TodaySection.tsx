import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { SectionCard, MetricTile, fmtMoney } from "./primitives";
import { todayLocalKey } from "@/lib/localDate";

export default function TodaySection() {
  const { selectedBusinessId } = usePlatformAuth();
  const ready = !!selectedBusinessId;

  const today = todayLocalKey();

  // A left embed keeps visits with no visible parent in the exact count.
  const scheduled = useQuery({
    queryKey: ["dash-today-scheduled", selectedBusinessId, today],
    enabled: ready,
    placeholderData: undefined,
    queryFn: async () => {
      const { data, count, error } = await supabase
        .from("platform_job_visits")
        .select("job:platform_jobs(total)", { count: "exact" })
        .eq("business_id", selectedBusinessId!)
        .eq("scheduled_date", today);
      if (error) throw error;
      const total = (data ?? []).reduce((sum, row) => sum + (Number(row.job?.total) || 0), 0);
      return { count: count ?? 0, total };
    },
  });

  const revenueCollected = useQuery({
    queryKey: ["dash-today-rev-col", selectedBusinessId, today],
    enabled: ready,
    queryFn: async () => {
      const { data } = await supabase
        .from("platform_payments")
        .select("amount")
        .eq("business_id", selectedBusinessId!)
        .eq("payment_date", today);
      return (data ?? []).reduce((s, r) => s + (Number(r.amount) || 0), 0);
    },
  });

  return (
    <SectionCard title="Today" subtitle="What's happening right now">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <MetricTile
          label="Jobs scheduled"
          value={scheduled.data?.count ?? 0}
          loading={scheduled.isPending}
          to="/platform/schedule"
        />
        <MetricTile
          label="Revenue scheduled"
          value={fmtMoney(scheduled.data?.total ?? 0)}
          loading={scheduled.isPending}
          to="/platform/schedule"
        />
        <MetricTile
          label="Revenue collected"
          value={fmtMoney(revenueCollected.data ?? 0)}
          loading={revenueCollected.isPending}
          to="/platform/payments"
          intent="good"
        />
      </div>
    </SectionCard>
  );
}
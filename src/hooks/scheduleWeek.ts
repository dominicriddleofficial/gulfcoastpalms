import { queryOptions } from "@tanstack/react-query";
import { startOfWeek, endOfWeek } from "date-fns";
import { supabase } from "@/integrations/supabase/client";

export type JobberJob = {
  id: string;
  source: "platform" | "jobber_import" | "jobber_synced";
  jobber_id: string | null;
  visit_id: string | null;
  job_id: string | null;
  customer_email: string | null;
  address: string | null;
  title: string | null;
  customer_id: string | null;
  client_name: string | null;
  client_phone: string | null;
  property_address: string | null;
  status: string;
  visit_status: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  total_amount: number | null;
  job_number: string | null;
  internal_notes: string | null;
  assigned_employee_names: string[] | null;
  business_id: string | null;
  property_id: string | null;
  service_items: ServiceItem[] | null;
};

export type ServiceItem = {
  name?: string | null;
  description?: string | null;
  quantity?: number | null;
  unit_price?: number | null;
  total?: number | null;
};

// The schedule needs raw visits, Sunday through Saturday. The dashboard
// uses normalized rows and Monday weeks, so its cache cannot serve this tab.
export function scheduleWeek(date: Date) {
  return { start: startOfWeek(date, { weekStartsOn: 0 }), end: endOfWeek(date, { weekStartsOn: 0 }) };
}

export function scheduleWeekQuery(businessId: string | null, range: ReturnType<typeof scheduleWeek>) {
  const start = range.start.toISOString();
  const end = range.end.toISOString();
  return queryOptions({
    queryKey: ["schedule-jobs", businessId, start, end],
    enabled: !!businessId,
    staleTime: 60_000,
    placeholderData: undefined,
    queryFn: async () => {
      if (!businessId) return [];
      const { data, error } = await supabase.rpc("get_schedule_jobs", {
        p_business_id: businessId, p_start: start, p_end: end,
      });
      if (error) throw error;
      return (data ?? []) as unknown as JobberJob[];
    },
  });
}

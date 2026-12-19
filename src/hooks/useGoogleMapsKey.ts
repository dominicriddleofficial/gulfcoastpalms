import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

/** Share one in-memory request across the schedule, address fields and timesheets. */
export function useGoogleMapsKey(enabled = true, retry = 0) {
  const { userId, selectedBusinessId, offlineMode, accessDenied } = usePlatformAuth();
  const active = enabled && !!userId && !offlineMode && !accessDenied;
  const { data, isLoading, error } = useQuery({
    queryKey: ["google-maps-key", userId, selectedBusinessId],
    enabled: active,
    placeholderData: undefined,
    staleTime: Infinity,
    retry,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("maps-config");
      if (error) throw error;
      if (!data?.apiKey) throw new Error(data?.error || "Maps API key unavailable");
      return data.apiKey as string;
    },
  });
  return { apiKey: active ? data ?? null : null, loading: isLoading, error };
}

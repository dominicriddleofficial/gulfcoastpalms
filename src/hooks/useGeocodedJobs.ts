import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type GeocodedAddress = { lat: number; lng: number };
type GeocodeResponse = { results?: Record<string, Partial<GeocodedAddress> & { status: string }> };

/** Resolve cached addresses first, then request missing coordinates in batches of 25. */
export function useGeocodedAddresses(addresses: string[]) {
  const [coords, setCoords] = useState<Record<string, GeocodedAddress>>({});
  const [loading, setLoading] = useState(false);

  // Reordering jobs or repeating an address should not trigger more requests.
  const key = JSON.stringify([...new Set(addresses.filter(Boolean))].sort());

  useEffect(() => {
    const unique: string[] = JSON.parse(key);
    if (!unique.length) {
      setCoords({});
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const next: Record<string, GeocodedAddress> = Object.create(null);
    setLoading(true);

    async function resolveAddresses() {
      const { data: cached } = await supabase
        .from("geocode_cache")
        .select("address, lat, lng")
        .in("address", unique)
        .eq("status", "success")
        .abortSignal(signal);
      if (signal.aborted) return;

      for (const row of cached ?? []) {
        if (row.lat != null && row.lng != null) {
          next[row.address] = { lat: Number(row.lat), lng: Number(row.lng) };
        }
      }

      const missing = unique.filter((address) => !next[address]);
      for (let i = 0; i < missing.length && !signal.aborted; i += 25) {
        try {
          const { data } = await supabase.functions.invoke<GeocodeResponse>("geocode", {
            body: { addresses: missing.slice(i, i + 25) },
            signal,
          });
          if (signal.aborted) return;
          for (const [address, result] of Object.entries(data?.results ?? {})) {
            if (result?.status === "success" && result.lat != null && result.lng != null) {
              next[address] = { lat: Number(result.lat), lng: Number(result.lng) };
            }
          }
        } catch (error) {
          if (!signal.aborted) console.error("[useGeocodedAddresses] geocode failed", error);
        }
      }
    }

    resolveAddresses()
      .catch((error) => {
        if (!signal.aborted) console.error("[useGeocodedAddresses] cache read failed", error);
      })
      .finally(() => {
        if (!signal.aborted) {
          setCoords(next);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [key]);

  return { coords, loading };
}

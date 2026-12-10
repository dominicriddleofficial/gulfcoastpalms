type Location = { id: string; metadata?: { business_id?: string }; deleted?: boolean | void };
type LocationApi = {
  retrieve: (id: string) => Promise<Location>;
  list: (params: { limit: number; starting_after?: string }) => Promise<{ data: Location[]; has_more: boolean }>;
};
export class LocationRefusal extends Error {}

/** Legacy callers omit location; assignments come exclusively from provider-held metadata. */
export async function resolveAssignedLocation(api: LocationApi, businessId: string, explicit: unknown): Promise<string> {
  if (explicit != null) {
    if (typeof explicit !== "string" || !/^tml_[A-Za-z0-9]+$/.test(explicit)) throw new LocationRefusal("Invalid terminal location.");
    const location = await api.retrieve(explicit);
    if (location.deleted || location.id !== explicit || location.metadata?.business_id !== businessId) throw new LocationRefusal("Terminal location is not assigned to this business.");
    return location.id;
  }
  let cursor: string | undefined;
  let assigned: string | undefined;
  // Fail closed rather than choosing an arbitrary assignment or scanning without a bound.
  for (let page = 0; page < 100; page++) {
    const result = await api.list({ limit: 100, ...(cursor ? { starting_after: cursor } : {}) });
    for (const location of result.data) {
      if (location.deleted || location.metadata?.business_id !== businessId) continue;
      if (assigned) throw new LocationRefusal("Multiple terminal locations are assigned; select a location.");
      assigned = location.id;
    }
    if (!result.has_more) {
      if (!assigned) throw new LocationRefusal("No terminal location is assigned to this business.");
      return assigned;
    }
    const last = result.data.at(-1)?.id;
    if (!last || last === cursor) break;
    cursor = last;
  }
  throw new LocationRefusal("Terminal location assignments could not be verified.");
}
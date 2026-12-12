import { useBusinessContext } from "@/contexts/BusinessContext";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export type PlatformRole = "owner" | "office_manager" | "manager" | "crew" | "arborist_only" | null;

// Derive the role from the current access result in the same render. A second
// per-user cache can outlive a membership change or flash the last workspace.
const priority = ["owner", "office_manager", "manager", "crew", "arborist_only"] as const;
export function useUserRole() {
  const { selectedBusinessId } = useBusinessContext();
  const { userId, loading: isLoading, businessAccess, isOwner } = usePlatformAuth();
  let role: PlatformRole = null;
  if (userId && !isLoading) {
    if (selectedBusinessId) {
      role = (businessAccess.find(a => a.business_id === selectedBusinessId)?.role_name as PlatformRole) ?? null;
    } else {
      role = isOwner ? "owner" : priority.find(r => businessAccess.some(a => a.role_name === r)) ?? null;
    }
  }

  return {
    userId,
    role,
    isOwner: role === "owner",
    isOfficeManager: role === "office_manager",
    isManager: role === "manager",
    isCrew: role === "crew",
    isClimber: role === "arborist_only",
    /** Owner OR manager — i.e. has full operational access (not crew). */
    isStaff: role === "owner" || role === "office_manager" || role === "manager",
    isLoading,
  };
}

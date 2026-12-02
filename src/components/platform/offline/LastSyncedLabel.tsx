import { useLastSyncedAt, useQueueStats } from "@/lib/offline/hooks";
import { processQueueOnce } from "@/lib/offline/sync";
import { useOfflineMode } from "@/hooks/useOfflineMode";
import { formatDistanceToNow } from "date-fns";
import { RefreshCw, CloudOff } from "lucide-react";

export default function LastSyncedLabel() {
  const ts = useLastSyncedAt();
  const { pending, syncing, failed } = useQueueStats();
  const { offline, savedAt } = useOfflineMode();

  // Offline read-only: nothing can sync, so don't claim or offer it.
  if (offline) {
    return (
      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1" data-testid="sync-label-offline">
        <CloudOff className="w-3 h-3" aria-hidden />
        {savedAt
          ? `Not syncing · saved copy from ${formatDistanceToNow(savedAt, { addSuffix: true })}`
          : "Not syncing · showing saved copy"}
      </span>
    );
  }

  return (
    <button
      onClick={() => void processQueueOnce()}
      className="text-[11px] text-muted-foreground inline-flex items-center gap-1 hover:text-foreground transition-colors"
      title="Tap to sync now"
    >
      <RefreshCw className={`w-3 h-3 ${syncing > 0 ? "animate-spin" : ""}`} />
      {ts ? `Synced ${formatDistanceToNow(ts, { addSuffix: true })}` : "Not synced yet"}
      {pending > 0 && ` · ${pending} pending`}
      {failed > 0 && ` · ${failed} failed`}
    </button>
  );
}

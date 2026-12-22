import Link from "next/link";

/** Whether a board can load: GHL connected, and the board's pipeline found there. */
export type GhlStatus = { connected: boolean; error: string | null };

/** Empty state when GHL isn't connected or the board's pipeline isn't in GHL (other boards keep working). */
export function GhlNotice({ status, what = "this board" }: { status: GhlStatus; what?: string }) {
  const missing = status.error?.startsWith("Pipeline not found in GHL");
  return (
    <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted">
      <div className="max-w-sm space-y-2">
        <div className="font-medium text-ink">{!status.connected ? "GHL not connected" : missing ? status.error : "Couldn't load GHL"}</div>
        {!status.connected ? (
          <div>
            <Link href="/admin/settings" className="font-medium text-navy hover:underline">
              Connect GHL in Settings
            </Link>{" "}
            and {what} fills in on its own.
          </div>
        ) : missing ? (
          <div>
            Add that pipeline in GHL, or pick its name in{" "}
            <Link href="/admin/settings" className="font-medium text-navy hover:underline">
              Settings
            </Link>
            , and {what} fills in on its own.
          </div>
        ) : (
          <div>{status.error}</div>
        )}
      </div>
    </div>
  );
}

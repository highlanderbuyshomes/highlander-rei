/**
 * From the THC admin's src/lib/buyers.ts. THC's REsimpli buyer sync is not copied: Highlander's inbox
 * threads come from GHL only (lib/hub/ghl-inbox.ts). What's left is shared by the inbox code.
 */

/** Last 10 digits, for matching the same person across records. */
export const phoneKey = (p: string | null | undefined) => (p ?? "").replace(/\D/g, "").slice(-10);

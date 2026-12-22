// Copied from the THC admin's src/app/admin/bulk-shared.ts (branded deal emails left behind).
/** What a bulk action sends to the server. `{first_name}` in a message or subject is filled in per person. */
export type BulkPayload = {
  message?: string;
  subject?: string;
  tags?: string[];
  value?: string;
};

export type BulkResult = { done: number; failed: { name: string; error: string }[]; error?: string };

/** One selected person: their id where the action runs, and a name for messages and errors. */
export type BulkTarget = { id: string; name: string; oppId?: string };

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";
export const personalize = (text: string, name: string) => text.replace(/\{\s*first_name\s*\}/gi, firstName(name) || "there");

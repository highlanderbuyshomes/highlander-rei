"use server";

// No-op stand-ins for the server actions the admin pages pass down as props. They only log; nothing
// reaches the database, GHL or Resend. (The playground's client guard stops action calls in the
// browser before they get here; these are the second line.)

const note = (name: string, args: unknown[]) => {
  if (process.env.NODE_ENV !== "development") return;
  console.info(`[playground] ${name}`, args.map((a) => (a instanceof FormData ? Object.fromEntries(a) : a)));
};

export async function noop(...args: unknown[]): Promise<void> {
  note("action", args);
}

export async function noopOk(...args: unknown[]): Promise<{ ok: boolean; error?: string; sent?: number }> {
  note("action", args);
  return { ok: true, sent: 0 };
}

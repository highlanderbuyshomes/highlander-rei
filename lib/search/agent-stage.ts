/** Where a listing agent we just reached lands on Agent Outreach: a "Contacted" stage if there is one, else the first. */
export function pickAgentStage<S extends { id: string; name: string; position?: number }>(stages: S[]): S | null {
  const ordered = [...stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return ordered.find((s) => /^contacted\b/i.test(s.name.trim())) ?? ordered[0] ?? null;
}

/** The opening text to a listing agent from Deal Search. */
export function agentFirstText(agentName: string, address: string, sender: string): string {
  const first = agentName.trim().split(/\s+/)[0] || "there";
  const street = address.split(",")[0].trim() || address.trim();
  return `Hey ${first}, it's ${sender || "Steven"} with eXp. Any offers on ${street}? My client is an investor. Are you free for a call?`;
}

/** The opening text to a listing agent; {agent}, {me} and {address} are filled in per agent. */
export const AGENT_TEXT_TEMPLATE = "Hey {agent}, it's {me} with eXp. Any offers on {address}? My client is an investor. Are you free for a call?";

export function fillAgentText(template: string, agentName: string, address: string, sender: string): string {
  const first = agentName.trim().split(/\s+/)[0] || "there";
  const street = address.split(",")[0].trim() || address.trim();
  return template.replaceAll("{agent}", first).replaceAll("{me}", sender || "Steven").replaceAll("{address}", street);
}

export function agentFirstText(agentName: string, address: string, sender: string): string {
  return fillAgentText(AGENT_TEXT_TEMPLATE, agentName, address, sender);
}

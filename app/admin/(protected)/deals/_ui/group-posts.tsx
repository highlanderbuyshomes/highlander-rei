"use client";

import { useState, useTransition } from "react";
import { cleared, postCaption, type FbDeal, type FbGroup } from "@/lib/fb-deals/model";
import { btnSecondary, field } from "../../_ui/look";
import { removeFbGroup, saveFbGroup, setGroupPosted } from "../actions";

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `${Math.max(m, 1)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};

/**
 * Facebook doesn't let apps post in groups, so groups are a checklist: copy the caption, download the
 * graphic, open the group, post, tick it off. Grok's own posts (logged through the connector) show here too.
 */
export function GroupPosts({ deal, groups: initial, onChanged }: { deal: FbDeal; groups: FbGroup[]; onChanged: () => void }) {
  const [groups, setGroups] = useState(initial);
  const [posts, setPosts] = useState(deal.groupPosts ?? []);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const ok = cleared(deal.status);
  const postOf = (g: string) => posts.find((p) => p.group === g);
  const others = posts.filter((p) => !groups.some((g) => g.name === p.group));
  const small = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-canvas disabled:opacity-50";

  const toggle = (group: string, posted: boolean) =>
    start(async () => {
      const r = await setGroupPosted(deal.id, group, posted);
      if (r.error) return setError(r.error);
      setError("");
      setPosts(r.deal?.groupPosts ?? []);
      onChanged();
    });

  return (
    <div className="space-y-3">
      {!ok && <p className="text-xs text-muted">Unlocks once the listing agent says it&apos;s okay to share.</p>}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className={small}
          disabled={!ok}
          onClick={() => {
            navigator.clipboard?.writeText(postCaption(deal)).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copied" : "Copy caption"}
        </button>
        <a className={`${small} ${ok ? "" : "pointer-events-none opacity-50"}`} href={`/api/fb-deals/graphic?id=${encodeURIComponent(deal.id)}&download=1`} aria-disabled={!ok}>
          Download graphic
        </a>
      </div>

      {groups.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {groups.map((g) => {
            const p = postOf(g.name);
            return (
              <li key={g.id} className="flex items-center gap-2.5 px-3 py-2">
                <input type="checkbox" className="h-4 w-4 accent-navy" checked={!!p} disabled={!ok || busy} onChange={(e) => toggle(g.name, e.target.checked)} aria-label={`Posted in ${g.name}`} />
                <div className="min-w-0 flex-1">
                  {g.url ? (
                    <a href={g.url} target="_blank" rel="noopener noreferrer" className="truncate text-sm text-ink hover:underline">
                      {g.name} ↗
                    </a>
                  ) : (
                    <span className="truncate text-sm text-ink">{g.name}</span>
                  )}
                  {p && (
                    <span className="block text-xs text-muted">
                      Posted {ago(p.at)}
                      {p.by === "grok" ? " by Grok" : ""}
                      {p.url && (
                        <>
                          {" · "}
                          <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-navy hover:underline">
                            the post
                          </a>
                        </>
                      )}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="text-xs text-muted hover:text-ink"
                  title="Take this group off your list"
                  onClick={() =>
                    start(async () => {
                      setGroups(await removeFbGroup(g.id));
                      onChanged();
                    })
                  }
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {others.length > 0 && (
        <ul className="space-y-1 text-xs text-muted">
          {others.map((p) => (
            <li key={p.group}>
              Posted in {p.group} {ago(p.at)}
              {p.by === "grok" ? " by Grok" : ""}
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await saveFbGroup(name, url);
            if (r.error) return setError(r.error);
            setGroups(r.groups ?? groups);
            setName("");
            setUrl("");
            setError("");
          });
        }}
      >
        <input className={`${field} h-8 min-w-0 flex-1 text-xs`} placeholder="Group name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <input className={`${field} h-8 min-w-0 flex-1 text-xs`} placeholder="https://facebook.com/groups/…" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} />
        <button type="submit" className={`${btnSecondary} h-8 px-3 text-xs`} disabled={busy || !name.trim()}>
          Add group
        </button>
      </form>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

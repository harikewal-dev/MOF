import { many } from "./db";

/**
 * Domain table for the request router (proxy.js): which site each client domain belongs to, its main address,
 * and whether it is an imported ("as it is") site. Cached for 30 seconds per server instance.
 */
const G = globalThis;
const bare = (h) => String(h || "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");

export async function snapshotSites() {
  const c = G.__mofSnap;
  if (c && Date.now() - c.at < 30_000) return c;
  let rows = [];
  try {
    rows = await many("SELECT id, domains, status, theme->>'mode' AS mode FROM sites WHERE NOT is_default AND status <> 'archived'");
  } catch {
    rows = c?.rows || [];
  }
  const exact = new Map();
  const hosts = new Map();
  for (const r of rows) {
    const primary = bare((r.domains || [])[0]);
    for (const d of r.domains || []) {
      exact.set(bare(d), { id: r.id, primary, snapshot: r.mode === "snapshot" });
      if (r.mode === "snapshot") hosts.set(bare(d).replace(/^www\./, ""), r.id);
    }
  }
  G.__mofSnap = { at: Date.now(), rows, hosts, exact, ids: new Set(rows.filter((r) => r.mode === "snapshot").map((r) => r.id)) };
  return G.__mofSnap;
}

import { many } from "./db";
import { HttpError } from "./auth";

/** null = the whole team (every site). A list = a client login limited to those sites. */
export async function cleanSiteIds(v) {
  if (v === null || v === undefined || v === "all") return null;
  const ids = [...new Set((Array.isArray(v) ? v : [v]).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  const known = new Set((await many("SELECT id FROM sites WHERE id = ANY($1)", [ids])).map((r) => r.id));
  const out = ids.filter((i) => known.has(i));
  // An empty list must never mean "every site".
  if (!out.length) throw new HttpError(400, "Choose at least one website for this login, or give them access to all sites.");
  return out;
}

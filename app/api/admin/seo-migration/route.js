import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { audit, copyMeta, saveLastAudit, lastAudit } from "@/lib/seo-migration";
import { importBySlug } from "@/lib/wp";

export const maxDuration = 300;

const slim = (a) => (a ? { ...a, wp: undefined } : null);

export const GET = handler(async (request) => {
  await requireApiUser(request, "admin");
  return json({ audit: slim(await lastAudit()) });
});

/** action: "audit" (read WordPress and compare), "copy-meta", "import-missing" */
export const POST = handler(async (request) => {
  const user = await requireApiUser(request, "admin");
  const b = await body(request);
  if (b.action === "audit") {
    const a = await audit(b.wpUrl);
    await saveLastAudit(a);
    return json({ audit: slim(a) });
  }
  const prev = await lastAudit();
  if (!prev) throw new HttpError(400, "Run the check first.");
  const results = [];
  if (b.action === "copy-meta") {
    results.push({ updated: await copyMeta(prev.rows) });
  } else if (b.action === "import-missing") {
    const missing = prev.rows.filter((r) => r.kind === "missing" && r.path.split("/").filter(Boolean).length === 1).slice(0, 15);
    for (const r of missing) {
      const slug = r.path.split("/").filter(Boolean)[0];
      results.push(await importBySlug({ wpUrl: prev.wpUrl, slug, user: user.email }).catch((e) => ({ slug, action: "error: " + e.message })));
    }
  } else {
    throw new HttpError(400, "Unknown action.");
  }
  const a = await audit(prev.wpUrl, prev.wp);
  await saveLastAudit(a);
  return json({ audit: slim(a), results });
});

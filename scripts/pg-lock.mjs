// One container updates the database at a time (ECS may start 2+ at once).
// Waits at most `maxMs` for the lock, then carries on: behind a connection pooler a lock
// can stay held after its owner disconnects, and a build must never hang on that.
export const LOCK_ID = 727001;

// Vercel already runs one build at a time, so there it tries once and moves on.
export async function takeLock(client, label, maxMs = process.env.VERCEL ? 0 : 90000) {
  const start = Date.now();
  do {
    const { rows } = await client.query("SELECT pg_try_advisory_lock($1) AS ok", [LOCK_ID]);
    if (rows[0].ok) return true;
    if (maxMs) await new Promise((r) => setTimeout(r, 3000));
  } while (Date.now() - start < maxMs);
  console.warn(`[${label}] lock still held (waited ${maxMs / 1000}s) (likely left behind by a pooled connection); continuing.`);
  return false;
}

export async function releaseLock(client) {
  try { await client.query("SELECT pg_advisory_unlock($1)", [LOCK_ID]); } catch {}
}

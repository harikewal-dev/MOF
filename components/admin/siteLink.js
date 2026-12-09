"use client";
/**
 * Public link to a path on the site being edited. MOF: the path itself. Another site: its live domain,
 * or a team preview while it has no domain or is still a draft.
 */
export function viewUrl(path = "/") {
  const p = path.startsWith("/") ? path : "/" + path;
  const s = typeof window !== "undefined" ? window.__MOF_SITE : null;
  if (!s || s.isDefault) return p;
  if (s.domain && s.status === "live") return `https://${s.domain}${p}`;
  return `/api/admin/sites/preview?id=${s.id}&path=${encodeURIComponent(p)}`;
}

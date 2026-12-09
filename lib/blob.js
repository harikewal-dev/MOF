import { put } from "@vercel/blob";
import { one, query } from "./db";

export function blobEnabled() {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

export async function uploadBuffer(filename, buffer, contentType) {
  if (!blobEnabled()) throw new Error("File uploads need Vercel Blob. Add BLOB_READ_WRITE_TOKEN (see README).");
  const safe = String(filename || "file").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-120);
  const res = await put(`uploads/${Date.now()}-${safe}`, buffer, { access: "public", contentType, addRandomSuffix: false });
  return res.url;
}

/** Copies a remote image (e.g. from the old WordPress site) to Blob once, and reuses the copy after that. */
export async function mirrorImage(sourceUrl, siteId = 1) {
  if (!blobEnabled() || !sourceUrl) return sourceUrl;
  const clean = sourceUrl.split("?")[0];
  const existing = await one("SELECT url FROM media WHERE site_id = $2 AND source_url = $1", [clean, siteId]);
  if (existing) return existing.url;
  try {
    const res = await fetch(clean);
    if (!res.ok) return sourceUrl;
    const buf = Buffer.from(await res.arrayBuffer());
    const name = clean.split("/").pop();
    const url = await uploadBuffer(`wp-${name}`, buf, res.headers.get("content-type") || undefined);
    await query("INSERT INTO media (source_url, url, filename, site_id) VALUES ($1, $2, $3, $4) ON CONFLICT (site_id, source_url) DO NOTHING", [clean, url, name, siteId]);
    return url;
  } catch {
    return sourceUrl;
  }
}

/** Rewrites every WordPress-hosted image inside an HTML string to its Blob copy. */
export async function mirrorImagesInHtml(html, host = "medicalofficeforce.com", siteId = 1) {
  if (!blobEnabled()) return html;
  const re = new RegExp(`https?://(?:www\\.)?${host.replace(/\./g, "\\.")}/wp-content/uploads/[^"'\\s)]+?\\.(?:png|jpe?g|gif|webp|svg)`, "gi");
  const urls = [...new Set(String(html).match(re) || [])];
  let out = String(html);
  for (const u of urls) {
    const copy = await mirrorImage(u, siteId);
    if (copy !== u) out = out.split(u).join(copy);
  }
  // srcset entries usually point at resized WordPress copies; drop them so the copied src is used.
  return out.replace(/\s(srcset|sizes)="[^"]*"/gi, "");
}

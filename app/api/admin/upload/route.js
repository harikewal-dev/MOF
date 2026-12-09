import { requireSite, HttpError } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { blobEnabled, uploadBuffer } from "@/lib/blob";
import { query } from "@/lib/db";

export const maxDuration = 60;

export const POST = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  if (!blobEnabled()) throw new HttpError(400, "Uploads need Vercel Blob (BLOB_READ_WRITE_TOKEN). You can paste an image URL instead.");
  const fd = await request.formData();
  const file = fd.get("file");
  if (!file || typeof file !== "object" || !file.size) throw new HttpError(400, "Choose a file.");
  if (file.size > 8 * 1024 * 1024) throw new HttpError(400, "Images must be under 8 MB.");
  if (!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type)) throw new HttpError(400, "Upload a PNG, JPG, WebP, GIF or SVG image.");
  const url = await uploadBuffer(file.name, Buffer.from(await file.arrayBuffer()), file.type);
  await query("INSERT INTO media (url, filename, site_id) VALUES ($1, $2, $3)", [url, file.name, site.id]);
  return json({ url });
});

import { handleUpload } from "@vercel/blob/client";
import { requireSite, HttpError } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { blobEnabled } from "@/lib/blob";
import { storageProvider, presignUpload } from "@/lib/storage";
import { kindOf } from "@/lib/files";
import { ALL_TYPES, MAX_BYTES } from "@/lib/files";

/**
 * Gives the dashboard a short-lived permission to upload one file straight to Vercel Blob from the browser.
 * Large files (PDFs, videos) never pass through this server, so there is no 4.5 MB request limit.
 */
export const POST = handler(async (request) => {
  await requireSite(request, "editor");
  if (!blobEnabled()) throw new HttpError(400, "File uploads need Vercel Blob. Connect a Blob store in Vercel (Storage → Blob).");
  const body = await request.json();
  // Amazon S3: a 10-minute signed upload link for this one file.
  if (body.presign) {
    if (storageProvider() !== "s3") return json({ mode: "blob" });
    const kind = kindOf(body.contentType, body.name);
    if (!kind) throw new HttpError(400, "This file type can't be uploaded.");
    if (Number(body.size) > kind.max) throw new HttpError(400, "This file is too large.");
    return json({ mode: "s3", ...(await presignUpload(body.name, body.contentType || "application/octet-stream")) });
  }
  if (storageProvider() !== "blob") throw new HttpError(400, "Uploads go through Amazon S3 on this server.");
  const result = await handleUpload({
    request,
    body,
    onBeforeGenerateToken: async (pathname) => {
      if (!/^uploads\/files\/[a-z0-9._-]+$/.test(pathname)) throw new Error("Invalid file name.");
      return { allowedContentTypes: ALL_TYPES, maximumSizeInBytes: MAX_BYTES, addRandomSuffix: true };
    },
  });
  return json(result);
});

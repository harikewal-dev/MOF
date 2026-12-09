import { handleUpload } from "@vercel/blob/client";
import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { blobEnabled } from "@/lib/blob";
import { ALL_TYPES, MAX_BYTES } from "@/lib/files";

/**
 * Gives the dashboard a short-lived permission to upload one file straight to Vercel Blob from the browser.
 * Large files (PDFs, videos) never pass through this server, so there is no 4.5 MB request limit.
 */
export const POST = handler(async (request) => {
  await requireApiUser(request, "editor");
  if (!blobEnabled()) throw new HttpError(400, "File uploads need Vercel Blob. Connect a Blob store in Vercel (Storage → Blob).");
  const body = await request.json();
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

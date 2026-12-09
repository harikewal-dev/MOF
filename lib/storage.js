/**
 * File storage, switchable by environment:
 *  - Amazon S3 (production on AWS, HIPAA): set S3_BUCKET and AWS_REGION (credentials come from the ECS task role).
 *    Public website files (images, imported CSS/JS) live under "public/", served through FILES_PUBLIC_URL (CloudFront).
 *    Private files (CVs from job applications) go to S3_PRIVATE_BUCKET (or "private/" in the same bucket) and are only
 *    ever handed out through short-lived signed links in the dashboard.
 *  - Vercel Blob (staging): BLOB_READ_WRITE_TOKEN.
 */
const s3On = () => !!(process.env.S3_BUCKET && (process.env.AWS_REGION || process.env.S3_REGION));
const blobOn = () => !!process.env.BLOB_READ_WRITE_TOKEN;
// Development only: files on the local disk, served by /api/local-file/… (never set this in production).
const localOn = () => !!process.env.LOCAL_FILES_DIR && process.env.NODE_ENV !== "production" || process.env.LOCAL_FILES_DIR_FORCE === "1";

export const storageProvider = () => (s3On() ? "s3" : blobOn() ? "blob" : localOn() ? "local" : "none");
export const storageEnabled = () => storageProvider() !== "none";

let s3client;
async function s3() {
  if (!s3client) {
    const { S3Client } = await import("@aws-sdk/client-s3");
    s3client = new S3Client({ region: process.env.S3_REGION || process.env.AWS_REGION });
  }
  return s3client;
}

const safeKey = (k) => String(k).replace(/^\/+/, "").replace(/\.\.+/g, ".").replace(/[^A-Za-z0-9._\-/]/g, "-").slice(0, 900);

export function publicUrlFor(key) {
  const base = (process.env.FILES_PUBLIC_URL || `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION || process.env.AWS_REGION}.amazonaws.com`).replace(/\/$/, "");
  return `${base}/${key}`;
}

/**
 * Stores a public file and returns its URL.
 * exactKey keeps the given folder path (imported websites keep their /wp-content/… structure); otherwise a unique name is made.
 */
export async function uploadBuffer(filename, buffer, contentType, { exactKey = false } = {}) {
  const base = String(filename || "file").toLowerCase().replace(/[^a-z0-9._/-]+/g, "-");
  const key = exactKey ? safeKey(base) : `uploads/${Date.now()}-${safeKey(base.split("/").pop()).slice(-120)}`;
  if (s3On()) {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const k = `public/${key}`;
    await (await s3()).send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: k, Body: buffer, ContentType: contentType, CacheControl: "public, max-age=31536000", ServerSideEncryption: process.env.S3_KMS_KEY_ID ? "aws:kms" : "AES256", SSEKMSKeyId: process.env.S3_KMS_KEY_ID || undefined }));
    return publicUrlFor(k);
  }
  if (blobOn()) {
    const { put } = await import("@vercel/blob");
    const res = await put(key, buffer, { access: "public", contentType, addRandomSuffix: false, allowOverwrite: true });
    return res.url;
  }
  if (localOn()) {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const file = path.join(process.env.LOCAL_FILES_DIR, key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, buffer);
    await fs.writeFile(file + ".type", contentType || "application/octet-stream");
    return `/api/local-file/${key}`;
  }
  throw new Error("File storage isn't connected. Set S3_BUCKET (AWS) or BLOB_READ_WRITE_TOKEN (Vercel).");
}

/** Private file (CVs etc.). Returns a storage reference, not a public link. */
export async function uploadPrivate(filename, buffer, contentType) {
  if (s3On()) {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const bucket = process.env.S3_PRIVATE_BUCKET || process.env.S3_BUCKET;
    const key = `private/${Date.now()}-${safeKey(String(filename).toLowerCase()).split("/").pop()}`;
    await (await s3()).send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: buffer, ContentType: contentType, ServerSideEncryption: process.env.S3_KMS_KEY_ID ? "aws:kms" : "AES256", SSEKMSKeyId: process.env.S3_KMS_KEY_ID || undefined }));
    return `s3private://${bucket}/${key}`;
  }
  return uploadBuffer(filename, buffer, contentType);
}

/** A 5-minute download link for a private file (dashboard only). Public links are returned unchanged. */
export async function privateLink(ref) {
  const m = String(ref || "").match(/^s3private:\/\/([^/]+)\/(.+)$/);
  if (!m) return ref;
  const { GetObjectCommand } = await import("@aws-sdk/client-s3");
  const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
  return getSignedUrl(await s3(), new GetObjectCommand({ Bucket: m[1], Key: m[2] }), { expiresIn: 300 });
}

/** For uploads straight from the dashboard browser to S3 (no size limit on the server). */
export async function presignUpload(name, contentType) {
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
  const key = `public/uploads/files/${Date.now()}-${safeKey(String(name).toLowerCase()).split("/").pop()}`;
  const sse = process.env.S3_KMS_KEY_ID ? { ServerSideEncryption: "aws:kms", SSEKMSKeyId: process.env.S3_KMS_KEY_ID } : { ServerSideEncryption: "AES256" };
  const url = await getSignedUrl(await s3(), new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, ContentType: contentType, ...sse }), { expiresIn: 600 });
  const headers = { "content-type": contentType, "x-amz-server-side-encryption": sse.ServerSideEncryption, ...(sse.SSEKMSKeyId ? { "x-amz-server-side-encryption-aws-kms-key-id": sse.SSEKMSKeyId } : {}) };
  return { url, headers, publicUrl: publicUrlFor(key) };
}

export async function deleteFile(url) {
  if (s3On()) {
    const base = (process.env.FILES_PUBLIC_URL || "").replace(/\/$/, "");
    const key = base && url.startsWith(base) ? url.slice(base.length + 1) : (url.match(/amazonaws\.com\/(.+)$/) || [])[1];
    if (!key) return;
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    await (await s3()).send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
    return;
  }
  if (blobOn() && /\.blob\.vercel-storage\.com\//.test(url)) {
    const { del } = await import("@vercel/blob");
    await del(url);
  }
}

/** Is this URL one of our stored files? (so the dashboard only records its own files) */
export function isOwnFileUrl(url) {
  const u = String(url || "");
  if (/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(u)) return true;
  if (process.env.FILES_PUBLIC_URL && u.startsWith(process.env.FILES_PUBLIC_URL.replace(/\/$/, "") + "/")) return true;
  if (process.env.S3_BUCKET && u.startsWith(`https://${process.env.S3_BUCKET}.s3.`)) return true;
  if (localOn() && u.startsWith("/api/local-file/")) return true;
  return false;
}

/** Reads a stored public file (used to pass imported site files through the site's own address). */
export async function readStored(url) {
  if (localOn() && String(url).startsWith("/api/local-file/")) {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const file = path.join(process.env.LOCAL_FILES_DIR, decodeURIComponent(url.slice("/api/local-file/".length)));
    const [buf, type] = await Promise.all([fs.readFile(file), fs.readFile(file + ".type", "utf8").catch(() => "")]);
    return new Response(buf, { headers: { "content-type": type } });
  }
  return fetch(url);
}

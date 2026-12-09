"use client";
import { upload } from "@vercel/blob/client";
import { api } from "./api";
import { kindOf, safeName, formatSize } from "@/lib/files";

/** Uploads one file straight from the browser to the site's file storage, then lists it in Files & media. */
export async function uploadFile(file, onProgress) {
  const kind = kindOf(file.type, file.name);
  if (!kind) throw new Error(`${file.name}: this file type can't be uploaded. Use images, PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP, MP4/WebM/MOV or MP3/M4A/WAV.`);
  if (file.size > kind.max) throw new Error(`${file.name} is ${formatSize(file.size)}. ${kind.label} can be up to ${formatSize(kind.max)}.`);
  // Production on AWS: a signed upload link to Amazon S3. Staging: Vercel Blob.
  const pre = await api("media/upload", { method: "POST", data: { presign: true, name: safeName(file.name), contentType: file.type || "application/octet-stream", size: file.size } });
  if (pre.mode === "s3") {
    await new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("PUT", pre.url);
      for (const [k, v] of Object.entries(pre.headers || {})) x.setRequestHeader(k, v);
      x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
      x.onload = () => (x.status < 300 ? resolve() : reject(new Error(`Upload failed (${x.status}).`)));
      x.onerror = () => reject(new Error("Upload failed. Check the S3 bucket's CORS settings."));
      x.send(file);
    });
    await api("media", { method: "POST", data: { url: pre.publicUrl, filename: file.name, title: file.name.replace(/\.[^.]+$/, ""), contentType: file.type, size: file.size } });
    return { url: pre.publicUrl, contentType: file.type };
  }
  const blob = await upload(`uploads/files/${safeName(file.name)}`, file, {
    access: "public",
    handleUploadUrl: "/api/admin/media/upload",
    headers: { "x-mof-admin": "1" },
    multipart: file.size > 20 * 1024 * 1024,
    onUploadProgress: (p) => onProgress?.(Math.round(p.percentage)),
  });
  const contentType = file.type || blob.contentType || "";
  await api("media", { method: "POST", data: { url: blob.url, filename: file.name, title: file.name.replace(/\.[^.]+$/, ""), contentType, size: file.size } });
  return { url: blob.url, contentType };
}

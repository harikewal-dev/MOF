"use client";
import { upload } from "@vercel/blob/client";
import { api } from "./api";
import { kindOf, safeName, formatSize } from "@/lib/files";

/** Uploads one file straight from the browser to the site's file storage, then lists it in Files & media. */
export async function uploadFile(file, onProgress) {
  const kind = kindOf(file.type, file.name);
  if (!kind) throw new Error(`${file.name}: this file type can't be uploaded. Use images, PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP, MP4/WebM/MOV or MP3/M4A/WAV.`);
  if (file.size > kind.max) throw new Error(`${file.name} is ${formatSize(file.size)}. ${kind.label} can be up to ${formatSize(kind.max)}.`);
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

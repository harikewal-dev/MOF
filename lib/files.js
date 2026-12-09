/** What can be uploaded in Files & media, and how big. Shared by the browser and the server. */
const MB = 1024 * 1024;

export const FILE_KINDS = [
  { kind: "image", label: "Images", max: 15 * MB, types: ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml", "image/avif"], ext: ["png", "jpg", "jpeg", "webp", "gif", "svg", "avif"] },
  {
    kind: "document", label: "Documents", max: 50 * MB,
    types: [
      "application/pdf",
      "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/csv", "text/plain", "application/zip", "application/x-zip-compressed",
    ],
    ext: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "csv", "txt", "zip"],
  },
  { kind: "video", label: "Videos", max: 250 * MB, types: ["video/mp4", "video/webm", "video/quicktime"], ext: ["mp4", "webm", "mov"] },
  { kind: "audio", label: "Audio", max: 50 * MB, types: ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "audio/x-wav"], ext: ["mp3", "m4a", "wav"] },
];

export const ALL_TYPES = FILE_KINDS.flatMap((k) => k.types);
export const ACCEPT = FILE_KINDS.flatMap((k) => k.ext.map((e) => "." + e)).join(",");
export const MAX_BYTES = Math.max(...FILE_KINDS.map((k) => k.max));

export function kindOf(type = "", name = "") {
  const ext = String(name).split(".").pop().toLowerCase();
  return FILE_KINDS.find((k) => k.types.includes(type) || k.ext.includes(ext)) || null;
}

export function formatSize(n) {
  const b = Number(n) || 0;
  if (!b) return "";
  if (b < 1024) return `${b} B`;
  if (b < MB) return `${Math.round(b / 1024)} KB`;
  return `${(b / MB).toFixed(b < 10 * MB ? 1 : 0)} MB`;
}

/** A tidy file name for storage: "Q1 Report (final).PDF" → "q1-report-final.pdf" */
export function safeName(name) {
  const s = String(name || "file").toLowerCase();
  const dot = s.lastIndexOf(".");
  const base = (dot > 0 ? s.slice(0, dot) : s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "file";
  const ext = dot > 0 ? s.slice(dot + 1).replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  return ext ? `${base}.${ext}` : base;
}

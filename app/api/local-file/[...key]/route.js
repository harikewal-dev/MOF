/** Development only: serves files stored by the local-disk storage (LOCAL_FILES_DIR). */
export async function GET(request, { params }) {
  if (!process.env.LOCAL_FILES_DIR || (process.env.NODE_ENV === "production" && process.env.LOCAL_FILES_DIR_FORCE !== "1")) return new Response("Not found", { status: 404 });
  const { key } = await params;
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const root = path.resolve(process.env.LOCAL_FILES_DIR);
  const file = path.resolve(root, key.map(decodeURIComponent).join("/"));
  if (!file.startsWith(root + path.sep)) return new Response("Not found", { status: 404 });
  try {
    const [buf, type] = await Promise.all([fs.readFile(file), fs.readFile(file + ".type", "utf8").catch(() => "application/octet-stream")]);
    return new Response(buf, { headers: { "content-type": type } });
  } catch { return new Response("Not found", { status: 404 }); }
}

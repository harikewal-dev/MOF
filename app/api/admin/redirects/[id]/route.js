import { requireApiUser } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { query } from "@/lib/db";

export const DELETE = handler(async (request, { params }) => {
  await requireApiUser(request, "publisher");
  const { id } = await params;
  await query("DELETE FROM redirects WHERE id = $1", [id]);
  return json({ ok: true });
});

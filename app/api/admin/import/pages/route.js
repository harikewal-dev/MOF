import { requireApiUser } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { listWpPages, importWpPages } from "@/lib/wp";

export const maxDuration = 300;

export const GET = handler(async (request) => {
  await requireApiUser(request, "admin");
  const wpUrl = new URL(request.url).searchParams.get("wpUrl") || undefined;
  return json({ pages: await listWpPages({ wpUrl }) });
});

export const POST = handler(async (request) => {
  const user = await requireApiUser(request, "admin");
  const b = await body(request);
  return json(await importWpPages({ wpUrl: b.wpUrl, ids: b.ids || [], user: user.email }));
});

import { verifyLogin, createSession } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";

const attempts = new Map();

export const POST = handler(async (request) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const a = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (a.length >= 10) return json({ error: "Too many attempts. Wait 15 minutes and try again." }, 429);
  const { email, password } = await body(request);
  const user = await verifyLogin(email, password);
  if (!user) {
    attempts.set(ip, [...a, now]);
    return json({ error: "Email or password is incorrect." }, 401);
  }
  attempts.delete(ip);
  await createSession(user);
  return json({ ok: true });
});

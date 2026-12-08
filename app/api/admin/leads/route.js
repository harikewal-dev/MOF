import { NextResponse } from "next/server";
import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, query } from "@/lib/db";

const csv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export const GET = handler(async (request) => {
  await requireApiUser(request, "editor");
  const rows = await many("SELECT * FROM leads ORDER BY created_at DESC LIMIT 5000");
  if (new URL(request.url).searchParams.get("format") === "csv") {
    const head = ["Date", "Name", "Email", "Phone", "Practice", "Service", "Specialty", "Collections", "Providers", "Billing", "Preferred time", "Bottlenecks", "Notes", "Page", "Status"];
    const lines = rows.map((r) => [new Date(r.created_at).toISOString(), r.name, r.email, r.phone, r.practice, r.service, r.data.specialty, r.data.collectionsLabel, r.data.providers, r.data.billing, r.data.slotET, (r.data.bottlenecks || []).join("; "), r.data.notes, r.page, r.status].map(csv).join(","));
    return new NextResponse([head.map(csv).join(","), ...lines].join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=mof-leads.csv" } });
  }
  return json({ leads: rows });
});

export const PUT = handler(async (request) => {
  await requireApiUser(request, "editor");
  const { id, status } = await body(request);
  if (!["new", "contacted", "booked", "won", "lost", "spam"].includes(status)) throw new HttpError(400, "Unknown status.");
  await query("UPDATE leads SET status = $2 WHERE id = $1", [id, status]);
  return json({ ok: true });
});

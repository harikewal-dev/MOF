"use client";

export async function api(path, { method = "GET", data, form } = {}) {
  const opts = { method, headers: { "x-mof-admin": "1" } };
  if (form) opts.body = form;
  else if (data !== undefined) {
    opts.headers["content-type"] = "application/json";
    opts.body = JSON.stringify(data);
  }
  const res = await fetch(`/api/admin/${path}`, opts);
  const out = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = "/admin/login?next=" + encodeURIComponent(window.location.pathname);
    throw new Error("Please sign in again.");
  }
  if (!res.ok) throw new Error(out.error || `Request failed (${res.status}).`);
  return out;
}

export function fmtDate(d) {
  if (!d) return "";
  return new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

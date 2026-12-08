"use client";
import { useState } from "react";

export default function LoginForm() {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/admin/auth/login", { method: "POST", headers: { "content-type": "application/json", "x-mof-admin": "1" }, body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(out.error || "Sign-in failed."); setBusy(false); return; }
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.href = next && next.startsWith("/admin") ? next : "/admin";
  }
  return (
    <form className="a-login" onSubmit={submit}>
      <h1>MOF Dashboard</h1>
      <p className="a-muted" style={{ marginTop: 0 }}>Sign in to manage the website.</p>
      {err ? <div className="a-msg err" role="alert">{err}</div> : null}
      <div className="a-field"><label htmlFor="em">Email</label><input id="em" name="email" type="email" autoComplete="username" required /></div>
      <div className="a-field"><label htmlFor="pw">Password</label><input id="pw" name="password" type="password" autoComplete="current-password" required /></div>
      <button className="a-btn primary" style={{ width: "100%" }} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

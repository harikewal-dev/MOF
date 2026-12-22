"use client";
import { useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg } from "./ui";

/** My account: change your own password. */
export default function Account() {
  const [f, setF] = useState({ current: "", next: "", again: "" });
  const [busy, setBusy] = useState(false);
  const [msg, say] = useMsg();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    if (f.next !== f.again) return say("err", "The two new passwords don't match.");
    setBusy(true);
    try { await api("auth/password", { method: "POST", data: { current: f.current, next: f.next } }); setF({ current: "", next: "", again: "" }); say("ok", "Password changed. Use the new one next time you sign in."); }
    catch (x) { say("err", x.message); } finally { setBusy(false); }
  }
  return (
    <>
      <div className="a-head"><div><h1>My account</h1><p>Change your password. If you've forgotten it, ask your Medical Office Force contact to reset it.</p></div></div>
      <form className="a-card" style={{ maxWidth: 460 }} onSubmit={save}>
        <Msg msg={msg} />
        <Field label="Current password"><input type="password" autoComplete="current-password" value={f.current} onChange={set("current")} required /></Field>
        <Field label="New password" hint="(at least 10 characters)"><input type="password" autoComplete="new-password" minLength={10} value={f.next} onChange={set("next")} required /></Field>
        <Field label="New password again"><input type="password" autoComplete="new-password" value={f.again} onChange={set("again")} required /></Field>
        <button className="a-btn primary" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
      </form>
    </>
  );
}

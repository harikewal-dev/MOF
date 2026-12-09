"use client";
import { useState } from "react";

export function Msg({ msg }) {
  if (!msg?.text) return null;
  return <div className={`a-msg ${msg.type || "info"}`} role={msg.type === "err" ? "alert" : "status"}>{msg.text}</div>;
}

export function useMsg() {
  const [msg, setMsg] = useState(null);
  return [msg, (type, text) => setMsg(text ? { type, text } : null)];
}

export function Field({ label, hint, children }) {
  return (
    <div className="a-field">
      <label>{label}{hint ? <> <span className="hint">{hint}</span></> : null}</label>
      {children}
    </div>
  );
}

export function Badge({ v }) {
  return <span className={`a-badge ${v}`}>{v}</span>;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="a-tabs" role="tablist">
      {tabs.map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}>{label}</button>
      ))}
    </div>
  );
}

export function ImageField({ value, onChange, api }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setErr("");
    try {
      if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
      const { uploadFile } = await import("./uploadFile");
      const { url } = await uploadFile(file);
      onChange(url);
    } catch (x) { setErr(x.message); } finally { setBusy(false); e.target.value = ""; }
  }
  return (
    <div>
      {value ? <img className="a-thumb" src={value} alt="" /> : null}
      <input className="a-in" value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder="https://… or upload" />
      <div className="a-row" style={{ marginTop: 6 }}>
        <label className="a-btn sm">{busy ? "Uploading…" : "Upload image"}<input type="file" accept="image/*" hidden onChange={upload} disabled={busy} /></label>
        <a className="a-btn sm" href="/admin/media" target="_blank" rel="noopener">Files & media</a>
        {value ? <button type="button" className="a-btn sm" onClick={() => onChange("")}>Remove</button> : null}
      </div>
      {err ? <p className="a-msg err" style={{ marginTop: 6 }}>{err}</p> : null}
    </div>
  );
}

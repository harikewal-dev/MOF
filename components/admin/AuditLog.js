"use client";
import { useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Msg, useMsg } from "./ui";

/** Audit log: every change in the dashboard and every sign-in, with filters and a CSV download. MOF team admins only. */
export default function AuditLog() {
  const [f, setF] = useState({ person: "", site: "", kind: "changes", from: "", to: "" });
  const [rows, setRows] = useState(null);
  const [sites, setSites] = useState([]);
  const [more, setMore] = useState(false);
  const [msg, say] = useMsg();
  const qs = (extra = {}) => new URLSearchParams(Object.entries({ ...f, ...extra }).filter(([, v]) => v)).toString();

  async function load(append = false) {
    try {
      const before = append && rows?.length ? rows[rows.length - 1].id : "";
      const d = await api(`audit?${qs({ before })}`);
      setRows(append ? [...rows, ...d.entries] : d.entries); setSites(d.sites); setMore(d.more);
    } catch (e) { say("err", e.message); }
  }
  useEffect(() => { load(); }, [f.kind, f.site]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <div className="a-head">
        <div><h1>Audit log</h1><p>Who changed what, on which website, when and from where. Sign-ins and refused requests are recorded too. Entries can't be edited or removed here.</p></div>
        <a className="a-btn" href={`/api/admin/audit?${qs({ format: "csv" })}`}>Export CSV</a>
      </div>
      <Msg msg={msg} />
      <div className="a-card" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end" }}>
        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Show
          <select className="a-in" value={f.kind} onChange={set("kind")}>
            <option value="changes">Changes</option><option value="signoffs">Clinician sign-offs</option><option value="signins">Sign-ins</option><option value="problems">Refused or failed</option><option value="all">Everything (incl. pages opened)</option>
          </select>
        </label>
        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Website
          <select className="a-in" value={f.site} onChange={set("site")}><option value="">All websites</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Person<input className="a-in" placeholder="Email contains…" value={f.person} onChange={set("person")} onKeyDown={(e) => e.key === "Enter" && load()} /></label>
        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>From<input className="a-in" type="date" value={f.from} onChange={set("from")} /></label>
        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>To<input className="a-in" type="date" value={f.to} onChange={set("to")} /></label>
        <button className="a-btn primary" onClick={() => load()}>Apply</button>
      </div>
      {!rows ? <p>Loading…</p> : !rows.length ? <p className="a-muted">Nothing matches these filters.</p> : (
        <table className="a-table">
          <thead><tr><th>When</th><th>Person</th><th>What</th><th>Website</th><th>Result</th><th>From</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="a-muted" style={{ whiteSpace: "nowrap" }}>{fmtDate(r.at)}</td>
                <td>{r.user_email || <span className="a-muted">unknown</span>}</td>
                <td title={`${r.method} ${r.path}`}>{r.label}</td>
                <td className="a-muted">{r.site_name || "—"}</td>
                <td>{r.status < 400 ? <span className="a-badge published">OK</span> : <span className="a-badge err">Refused ({r.status})</span>}</td>
                <td className="a-muted" style={{ fontSize: 12 }}>{r.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {more ? <p><button className="a-btn" onClick={() => load(true)}>Load more</button></p> : null}
    </>
  );
}

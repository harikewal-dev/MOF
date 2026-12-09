"use client";
import { Fragment, useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Msg, useMsg } from "./ui";

const ST = ["new", "contacted", "booked", "won", "lost", "spam"];

export default function Leads() {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [msg, say] = useMsg();
  useEffect(() => { api("leads").then((d) => setRows(d.leads)).catch((e) => say("err", e.message)); }, []);
  async function setStatus(l, status) {
    try { await api("leads", { method: "PUT", data: { id: l.id, status } }); setRows(rows.map((r) => (r.id === l.id ? { ...r, status } : r))); } catch (e) { say("err", e.message); }
  }
  const delivered = (d) => Object.entries(d || {}).map(([k, v]) => `${k}: ${v.ok ? "sent" : "failed"}`).join(", ") || "Saved here only";
  async function resend(l) {
    try { await api("monday", { method: "POST", data: { action: "resend", id: l.id } }); say("ok", `Sent ${l.name} to monday.com.`); setRows(rows.map((r) => (r.id === l.id ? { ...r, delivery: { ...(r.delivery || {}), monday: { ok: true } } } : r))); } catch (e) { say("err", e.message); }
  }
  return (
    <>
      <div className="a-head"><div><h1>Leads</h1><p>Every Book a Demo request and every visitor who started a Talk to Daisy voice call. Also sent to monday.com when it is connected in Settings.</p></div><a className="a-btn" href="/api/admin/leads?format=csv">Download CSV</a></div>
      <Msg msg={msg} />
      {!rows ? <p>Loading…</p> : (
        <table className="a-table"><thead><tr><th>Contact</th><th>Practice</th><th>Service</th><th>Preferred time</th><th>Status</th><th>Received</th></tr></thead><tbody>
          {rows.map((l) => (
            <Fragment key={l.id}>
              <tr>
                <td><button className="a-btn sm" onClick={() => setOpen(open === l.id ? null : l.id)}>{open === l.id ? "▾" : "▸"}</button> <b>{l.name}</b>{l.data?.source === "daisy" ? <span className="a-badge" style={{ marginLeft: 6 }}>Daisy</span> : null}<br />{l.email ? <><a href={`mailto:${l.email}`}>{l.email}</a><br /></> : null}{l.phone}</td>
                <td>{l.practice}<div className="a-muted">{l.data.specialty}</div></td>
                <td>{l.service}</td>
                <td>{l.data.slotET}</td>
                <td><select className="a-in" value={l.status} onChange={(e) => setStatus(l, e.target.value)}>{ST.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td className="a-muted">{fmtDate(l.created_at)}<div style={{ fontSize: ".75rem" }}>{delivered(l.delivery)}</div>{!l.delivery?.monday?.ok ? <button className="a-btn sm" onClick={() => resend(l)}>Send to monday.com</button> : l.delivery.monday.url ? <a href={l.delivery.monday.url} target="_blank" rel="noopener" style={{ fontSize: ".75rem" }}>Open in monday.com</a> : null}</td>
              </tr>
              {open === l.id ? (
                <tr><td colSpan={6} style={{ background: "#F8FAFC" }}>
                  {l.data?.source === "daisy" ? <><b>Talk to Daisy:</b> entered their name and phone to start a voice call. They agreed to be contacted at this number.<br /><b>Page:</b> {l.page}</> : <>
                  <b>Role:</b> {l.data.role} · <b>Providers:</b> {l.data.providers} · <b>Billing today:</b> {l.data.billing} · <b>Monthly collections:</b> {l.data.collectionsLabel} · <b>Plan:</b> {l.data.plan}<br />
                  <b>Slowing them down:</b> {(l.data.bottlenecks || []).join(", ")}<br />
                  <b>Notes:</b> {l.data.notes || "—"}<br /><b>Page:</b> {l.page}</>}
                </td></tr>
              ) : null}
            </Fragment>
          ))}
          {!rows.length ? <tr><td colSpan={6} className="a-muted">No leads yet.</td></tr> : null}
        </tbody></table>
      )}
    </>
  );
}

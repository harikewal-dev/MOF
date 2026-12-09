"use client";
import { Fragment, useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Msg, useMsg } from "./ui";

const ST = ["new", "reviewing", "interview", "rejected", "hired"];

export default function Applications() {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [msg, say] = useMsg();
  useEffect(() => { api("applications").then((d) => setRows(d.applications)).catch((e) => say("err", e.message)); }, []);
  async function setStatus(a, status) {
    try { await api("applications", { method: "PUT", data: { id: a.id, status } }); setRows(rows.map((r) => (r.id === a.id ? { ...r, status } : r))); } catch (e) { say("err", e.message); }
  }
  return (
    <>
      <div className="a-head"><div><h1>Applications</h1><p>Everyone who applied through the built-in careers form.</p></div></div>
      <Msg msg={msg} />
      {!rows ? <p>Loading…</p> : (
        <table className="a-table"><thead><tr><th>Applicant</th><th>Role</th><th>Contact</th><th>CV</th><th>Status</th><th>Received</th></tr></thead><tbody>
          {rows.map((a) => (
            <Fragment key={a.id}>
              <tr>
                <td><button className="a-btn sm" onClick={() => setOpen(open === a.id ? null : a.id)}>{open === a.id ? "▾" : "▸"}</button> <b>{a.name}</b></td>
                <td>{a.job_title}</td>
                <td><a href={`mailto:${a.email}`}>{a.email}</a><br />{a.phone}</td>
                <td>{a.resume_url ? <a href={`/api/admin/applications/file?id=${a.id}`} target="_blank" rel="noopener">Download CV</a> : null}{a.linkedin ? <><br /><a href={a.linkedin} target="_blank" rel="noopener">LinkedIn</a></> : null}</td>
                <td><select className="a-in" value={a.status} onChange={(e) => setStatus(a, e.target.value)}>{ST.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td className="a-muted">{fmtDate(a.created_at)}</td>
              </tr>
              {open === a.id ? <tr><td colSpan={6} style={{ whiteSpace: "pre-wrap", background: "#F8FAFC" }}>{a.cover_letter || "No message."}</td></tr> : null}
            </Fragment>
          ))}
          {!rows.length ? <tr><td colSpan={6} className="a-muted">No applications yet.</td></tr> : null}
        </tbody></table>
      )}
    </>
  );
}

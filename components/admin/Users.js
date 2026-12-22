"use client";
import { SECTIONS } from "@/lib/sections";
import { useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Msg, useMsg } from "./ui";

const ROLES = [["admin", "Admin: everything, including settings"], ["publisher", "Publisher: edit pages, approve and publish posts and jobs"], ["editor", "Editor: write drafts and submit them for review"]];

/** Team members see every site. Client logins only see the sites ticked for them. */
export default function Users() {
  const [users, setUsers] = useState(null);
  const [sites, setSites] = useState([]);
  const [f, setF] = useState({ email: "", name: "", password: "", role: "editor", access: "all", siteIds: [], parts: "all", sections: [] });
  const [secEdit, setSecEdit] = useState(null);
  const [editing, setEditing] = useState(null);
  const [msg, say] = useMsg();
  const load = () => api("users").then((d) => setUsers(d.users)).catch((e) => say("err", e.message));
  useEffect(() => { load(); api("sites").then((d) => setSites(d.sites.filter((s) => s.status !== "archived"))).catch(() => {}); }, []);
  const siteName = (id) => sites.find((s) => s.id === Number(id))?.name || `Site ${id}`;

  async function add(e) {
    e.preventDefault();
    try {
      await api("users", { method: "POST", data: { ...f, siteIds: f.access === "all" ? null : f.siteIds, sections: f.parts === "all" ? null : f.sections } });
      setF({ email: "", name: "", password: "", role: "editor", access: "all", siteIds: [], parts: "all", sections: [] });
      say("ok", "User added. Share the password with them securely (not by email in the same message as the address).");
      load();
    } catch (x) { say("err", x.message); }
  }
  async function reviewer(u, on) {
    let title = u.reviewer_title || "";
    if (on) { const t = prompt(`Credentials shown with ${u.name || u.email}'s sign-offs (for example "MD, FACC" or "RN")`, title); if (t === null) return; title = t; }
    try { await api(`users/${u.id}`, { method: "PUT", data: { is_reviewer: on, reviewer_title: title } }); say("ok", on ? `${u.name || u.email} can now sign off AI-written pages and posts.` : "Reviewer role removed."); load(); } catch (x) { say("err", x.message); }
  }
  async function unlock(u) { try { await api(`users/${u.id}`, { method: "PUT", data: { unlock: true } }); say("ok", "Account unlocked."); load(); } catch (x) { say("err", x.message); } }
  async function role(u, r) { try { await api(`users/${u.id}`, { method: "PUT", data: { role: r } }); load(); } catch (x) { say("err", x.message); } }
  async function saveAccess(u, siteIds) { try { await api(`users/${u.id}`, { method: "PUT", data: { siteIds } }); setEditing(null); say("ok", "Access updated."); load(); } catch (x) { say("err", x.message); } }
  async function saveSections(u, sections) { try { await api(`users/${u.id}`, { method: "PUT", data: { sections } }); setSecEdit(null); say("ok", "Access updated. It applies the next time they open a page."); load(); } catch (x) { say("err", x.message); } }
  const secLabel = (k) => SECTIONS.find(([key]) => key === k)?.[1] || k;
  async function reset(u) { const pw = prompt(`New password for ${u.email} (10+ characters)`); if (!pw) return; try { await api(`users/${u.id}`, { method: "PUT", data: { password: pw } }); say("ok", "Password changed."); } catch (x) { say("err", x.message); } }
  async function del(u) { if (!confirm(`Remove ${u.email}? They will no longer be able to sign in.`)) return; try { await api(`users/${u.id}`, { method: "DELETE" }); load(); } catch (x) { say("err", x.message); } }

  const PartPicker = ({ value, onChange }) => (
    <div style={{ display: "grid", gap: 4, padding: 8, border: "1px solid #E2E8F0", borderRadius: 8 }}>
      {SECTIONS.map(([k, label, hint]) => (
        <label key={k} style={{ fontWeight: 400, display: "flex", gap: 6, alignItems: "flex-start" }}>
          <input type="checkbox" style={{ marginTop: 3 }} checked={value.includes(k)} onChange={(e) => onChange(e.target.checked ? [...value, k] : value.filter((x) => x !== k))} />
          <span>{label}<br /><span className="a-muted" style={{ fontSize: 12 }}>{hint}</span></span>
        </label>
      ))}
      <span className="a-muted" style={{ fontSize: 12 }}>Files & media is always included, for pictures. Settings, users and other websites are never included.</span>
    </div>
  );
  const SitePicker = ({ value, onChange }) => (
    <div style={{ display: "grid", gap: 4, maxHeight: 180, overflowY: "auto", padding: 8, border: "1px solid #E2E8F0", borderRadius: 8 }}>
      {sites.map((s) => (
        <label key={s.id} style={{ fontWeight: 400 }}>
          <input type="checkbox" checked={value.includes(s.id)} onChange={(e) => onChange(e.target.checked ? [...value, s.id] : value.filter((x) => x !== s.id))} /> {s.name} <span className="a-muted">{s.domains?.[0] || ""}</span>
        </label>
      ))}
    </div>
  );

  return (
    <>
      <div className="a-head"><div><h1>Users</h1><p>Who can sign in, what they can do, and which websites they can see. Client logins only ever see their own site. Clinician reviewers sign off pages and posts written or changed by Claude before they go live.</p></div></div>
      <Msg msg={msg} />
      <div className="a-grid" style={{ gridTemplateColumns: "minmax(0,1.9fr) minmax(280px,1fr)", alignItems: "start" }}>
        <div style={{ overflowX: "auto" }}>
          {!users ? <p>Loading…</p> : (
            <table className="a-table"><thead><tr><th>User</th><th>Role</th><th>Clinician reviewer</th><th>Access</th><th></th></tr></thead><tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.name || u.email}</b><div className="a-muted">{u.email} · since {fmtDate(u.created_at)}</div>
                    {u.locked_until && new Date(u.locked_until) > new Date() ? <div><span className="a-badge err">Locked until {new Date(u.locked_until).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span> <button className="a-btn sm" onClick={() => unlock(u)}>Unlock</button></div> : null}</td>
                  <td><select className="a-in" style={{ minWidth: 112 }} value={u.role} onChange={(e) => role(u, e.target.value)}>{ROLES.map(([r]) => <option key={r}>{r}</option>)}</select></td>
                  <td style={{ minWidth: 150 }}>
                    <label style={{ fontWeight: 400, display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={!!u.is_reviewer} onChange={(e) => reviewer(u, e.target.checked)} /> Can sign off</label>
                    {u.is_reviewer ? <div className="a-muted" style={{ fontSize: 12 }}>{u.reviewer_title || "no credentials set"} · <button className="a-link" style={{ background: "none", border: 0, padding: 0, color: "inherit", textDecoration: "underline", cursor: "pointer", fontSize: 12 }} onClick={() => reviewer(u, true)}>edit</button></div> : null}
                  </td>
                  <td style={{ minWidth: 200 }}>
                    {editing?.id === u.id ? (
                      <div>
                        <label style={{ fontWeight: 400 }}><input type="radio" checked={editing.all} onChange={() => setEditing({ ...editing, all: true })} /> All sites (MOF team)</label>
                        <label style={{ fontWeight: 400 }}><input type="radio" checked={!editing.all} onChange={() => setEditing({ ...editing, all: false })} /> Only these sites (client)</label>
                        {!editing.all ? <SitePicker value={editing.ids} onChange={(ids) => setEditing({ ...editing, ids })} /> : null}
                        <div className="a-row" style={{ marginTop: 6 }}><button className="a-btn sm primary" onClick={() => saveAccess(u, editing.all ? null : editing.ids)}>Save</button><button className="a-btn sm" onClick={() => setEditing(null)}>Cancel</button></div>
                      </div>
                    ) : (
                      <>
                        {u.site_ids == null ? <span className="a-badge ok">All sites · team</span> : u.site_ids.map((id) => <span key={id} className="a-badge" style={{ marginRight: 4 }}>{siteName(id)}</span>)}
                        <div style={{ marginTop: 4, fontSize: 12.5 }}>{Array.isArray(u.sections) ? <>Only: {u.sections.map(secLabel).join(", ")}</> : <span className="a-muted">All parts of the dashboard</span>}</div>
                        {secEdit?.id === u.id ? (
                          <div style={{ marginTop: 6 }}>
                            <label style={{ fontWeight: 400 }}><input type="radio" checked={secEdit.all} onChange={() => setSecEdit({ ...secEdit, all: true })} /> Everything their role allows</label>
                            <label style={{ fontWeight: 400 }}><input type="radio" checked={!secEdit.all} onChange={() => setSecEdit({ ...secEdit, all: false })} /> Only some parts</label>
                            {!secEdit.all ? <PartPicker value={secEdit.parts} onChange={(parts) => setSecEdit({ ...secEdit, parts })} /> : null}
                            <div className="a-row" style={{ marginTop: 6 }}><button className="a-btn sm primary" onClick={() => saveSections(u, secEdit.all ? null : secEdit.parts)}>Save</button><button className="a-btn sm" onClick={() => setSecEdit(null)}>Cancel</button></div>
                          </div>
                        ) : null}
                        <div className="a-row" style={{ gap: 6 }}><button className="a-btn sm" style={{ marginTop: 4 }} onClick={() => setEditing({ id: u.id, all: u.site_ids == null, ids: (u.site_ids || []).map(Number) })}>Change sites</button><button className="a-btn sm" style={{ marginTop: 4 }} onClick={() => setSecEdit({ id: u.id, all: !Array.isArray(u.sections), parts: u.sections || [] })}>Change parts</button></div>
                      </>
                    )}
                  </td>
                  <td><div className="a-row"><button className="a-btn sm" onClick={() => reset(u)}>Password</button><button className="a-btn sm danger" onClick={() => del(u)}>Remove</button></div></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
        <form className="a-card" onSubmit={add}>
          <h3>Add a user</h3>
          <div className="a-field"><label>Email</label><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div className="a-field"><label>Name</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="a-field"><label>Temporary password</label><input type="text" required minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
          <div className="a-field"><label>Websites</label>
            <label style={{ display: "block", fontWeight: 400 }}><input type="radio" checked={f.access === "all"} onChange={() => setF({ ...f, access: "all" })} /> All sites (a Medical Office Force team member)</label>
            <label style={{ display: "block", fontWeight: 400 }}><input type="radio" checked={f.access === "some"} onChange={() => setF({ ...f, access: "some" })} /> Only these sites (a client)</label>
            {f.access === "some" ? <SitePicker value={f.siteIds} onChange={(siteIds) => setF({ ...f, siteIds })} /> : null}
          </div>
          <div className="a-field"><label>What can they use?</label>
            <label style={{ display: "block", fontWeight: 400 }}><input type="radio" checked={f.parts === "all"} onChange={() => setF({ ...f, parts: "all" })} /> Everything their role allows</label>
            <label style={{ display: "block", fontWeight: 400 }}><input type="radio" checked={f.parts === "some"} onChange={() => setF({ ...f, parts: "some" })} /> Only some parts (for example blog posts only)</label>
            {f.parts === "some" ? <PartPicker value={f.sections} onChange={(sections) => setF({ ...f, sections })} /> : null}
          </div>
          <div className="a-field"><label>Role</label>{ROLES.map(([r, d]) => <label key={r} style={{ display: "block", fontWeight: 400 }}><input type="radio" checked={f.role === r} onChange={() => setF({ ...f, role: r })} /> {d}</label>)}
            {f.access === "some" ? <p className="a-muted" style={{ fontSize: ".85rem" }}>A client admin manages their own site's pages, design, settings and leads. They can't see other sites, users or the Claude connection.</p> : null}
          </div>
          <button className="a-btn primary">Add user</button>
        </form>
      </div>
    </>
  );
}

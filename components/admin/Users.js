"use client";
import { useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Msg, useMsg } from "./ui";

const ROLES = [["admin", "Admin: everything, including settings and users"], ["publisher", "Publisher: edit pages, approve and publish posts and jobs"], ["editor", "Editor: write drafts and submit them for review"]];

export default function Users() {
  const [users, setUsers] = useState(null);
  const [f, setF] = useState({ email: "", name: "", password: "", role: "editor" });
  const [msg, say] = useMsg();
  const load = () => api("users").then((d) => setUsers(d.users)).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);
  async function add(e) {
    e.preventDefault();
    try { await api("users", { method: "POST", data: f }); setF({ email: "", name: "", password: "", role: "editor" }); say("ok", "User added. Share the password with them securely."); load(); } catch (x) { say("err", x.message); }
  }
  async function role(u, r) { try { await api(`users/${u.id}`, { method: "PUT", data: { role: r } }); load(); } catch (x) { say("err", x.message); } }
  async function reset(u) { const pw = prompt(`New password for ${u.email} (10+ characters)`); if (!pw) return; try { await api(`users/${u.id}`, { method: "PUT", data: { password: pw } }); say("ok", "Password changed."); } catch (x) { say("err", x.message); } }
  async function del(u) { if (!confirm(`Remove ${u.email}?`)) return; try { await api(`users/${u.id}`, { method: "DELETE" }); load(); } catch (x) { say("err", x.message); } }
  return (
    <>
      <div className="a-head"><div><h1>Users</h1><p>Who can sign in to this dashboard, and what they can do.</p></div></div>
      <Msg msg={msg} />
      <div className="a-grid a-g2">
        <div>
          {!users ? <p>Loading…</p> : (
            <table className="a-table"><thead><tr><th>User</th><th>Role</th><th></th></tr></thead><tbody>
              {users.map((u) => <tr key={u.id}><td><b>{u.name || u.email}</b><div className="a-muted">{u.email} · since {fmtDate(u.created_at)}</div></td><td><select className="a-in" value={u.role} onChange={(e) => role(u, e.target.value)}>{ROLES.map(([r]) => <option key={r}>{r}</option>)}</select></td><td><div className="a-row"><button className="a-btn sm" onClick={() => reset(u)}>Password</button><button className="a-btn sm danger" onClick={() => del(u)}>Remove</button></div></td></tr>)}
            </tbody></table>
          )}
        </div>
        <form className="a-card" onSubmit={add}>
          <h3>Add a user</h3>
          <div className="a-field"><label>Email</label><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div className="a-field"><label>Name</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="a-field"><label>Temporary password</label><input type="text" required minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
          <div className="a-field"><label>Role</label>{ROLES.map(([r, d]) => <label key={r} style={{ display: "block", fontWeight: 400 }}><input type="radio" checked={f.role === r} onChange={() => setF({ ...f, role: r })} /> {d}</label>)}</div>
          <button className="a-btn primary">Add user</button>
        </form>
      </div>
    </>
  );
}

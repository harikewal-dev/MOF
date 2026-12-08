"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Msg, useMsg } from "./ui";

export default function Redirects() {
  const [rows, setRows] = useState(null);
  const [f, setF] = useState({ source: "", destination: "", code: 301 });
  const [bulk, setBulk] = useState("");
  const [q, setQ] = useState("");
  const [msg, say] = useMsg();
  const load = () => api("redirects").then((d) => setRows(d.redirects)).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);
  async function add(e) {
    e.preventDefault();
    try { await api("redirects", { method: "POST", data: f }); setF({ source: "", destination: "", code: 301 }); say("ok", "Redirect saved."); load(); } catch (x) { say("err", x.message); }
  }
  async function addBulk() {
    const rowsIn = bulk.split("\n").map((l) => l.split(/[,\t]/).map((s) => s.trim())).filter((r) => r[0] && r[1]).map(([source, destination, code]) => ({ source, destination, code }));
    try { const out = await api("redirects", { method: "POST", data: { bulk: rowsIn } }); setBulk(""); say("ok", `${out.saved} redirects saved.`); load(); } catch (x) { say("err", x.message); }
  }
  async function del(r) {
    if (!confirm(`Delete the redirect from ${r.source}?`)) return;
    try { await api(`redirects/${r.id}`, { method: "DELETE" }); load(); } catch (x) { say("err", x.message); }
  }
  const list = (rows || []).filter((r) => !q || (r.source + r.destination).includes(q));
  return (
    <>
      <div className="a-head"><div><h1>Redirects</h1><p>Send old addresses (for example from the WordPress site) to their new pages. Use 301 for permanent moves.</p></div></div>
      <Msg msg={msg} />
      <div className="a-grid a-g2">
        <form className="a-card" onSubmit={add}>
          <h3>Add one</h3>
          <div className="a-inline3">
            <input className="a-in" required placeholder="/old-address" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} />
            <input className="a-in" required placeholder="/new-address" value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} />
            <select className="a-in" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })}><option value={301}>301</option><option value={302}>302</option></select>
            <button className="a-btn primary">Add</button>
          </div>
        </form>
        <div className="a-card">
          <h3>Paste many</h3>
          <textarea className="a-in a-code" rows={4} placeholder={"/old-page,/new-page\n/another-old,/another-new,301"} value={bulk} onChange={(e) => setBulk(e.target.value)} />
          <button className="a-btn" style={{ marginTop: 6 }} onClick={addBulk}>Save all</button>
        </div>
      </div>
      <input className="a-in" placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} style={{ margin: "0 0 12px", maxWidth: 320 }} />
      {!rows ? <p>Loading…</p> : (
        <table className="a-table"><thead><tr><th>From</th><th>To</th><th>Type</th><th>Hits</th><th></th></tr></thead><tbody>
          {list.map((r) => <tr key={r.id}><td><code>{r.source}</code></td><td><code>{r.destination}</code></td><td>{r.code}</td><td>{r.hits}</td><td><button className="a-btn sm danger" onClick={() => del(r)}>Delete</button></td></tr>)}
        </tbody></table>
      )}
    </>
  );
}

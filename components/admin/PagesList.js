"use client";
import { viewUrl } from "./siteLink";
import { useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Badge, Msg, useMsg } from "./ui";

export default function PagesList() {
  const [pages, setPages] = useState(null);
  const [q, setQ] = useState("");
  const [msg, say] = useMsg();
  useEffect(() => { api("pages").then((d) => setPages(d.pages)).catch((e) => say("err", e.message)); }, []);
  async function create() {
    const title = prompt("Page title");
    if (!title) return;
    try { const { id } = await api("pages", { method: "POST", data: { title } }); window.location.href = `/admin/pages/${id}`; } catch (e) { say("err", e.message); }
  }
  const list = (pages || []).filter((p) => !q || (p.title + p.slug).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="a-head"><div><h1>Pages</h1><p>Every page of the website. Open one to edit it by hand or ask Claude to change it.</p></div><button className="a-btn primary" onClick={create}>New page</button></div>
      <Msg msg={msg} />
      <input className="a-in" placeholder="Search pages…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12, maxWidth: 360 }} />
      {!pages ? <p>Loading…</p> : (
        <table className="a-table"><thead><tr><th>Page</th><th>Address</th><th>Status</th><th>Updated</th></tr></thead><tbody>
          {list.map((p) => (
            <tr key={p.id}>
              <td><a href={`/admin/pages/${p.id}`}><b>{p.title}</b></a></td>
              <td><a href={viewUrl(p.slug === "home" ? "/" : `/${p.slug}/`)} target="_blank" rel="noopener">{p.slug === "home" ? "/" : `/${p.slug}/`}</a></td>
              <td><Badge v={p.status} /> {p.noindex ? <span className="a-badge">noindex</span> : null} {p.source === "wordpress" ? <Badge v="wordpress" /> : null}</td>
              <td className="a-muted">{fmtDate(p.updated_at)}{p.updated_by ? ` · ${p.updated_by}` : ""}</td>
            </tr>
          ))}
        </tbody></table>
      )}
    </>
  );
}

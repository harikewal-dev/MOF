"use client";
import { useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Badge, Msg, useMsg, Tabs } from "./ui";

export default function PostsList() {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [msg, say] = useMsg();
  useEffect(() => {
    const t = setTimeout(() => {
      api(`posts?status=${status}&q=${encodeURIComponent(q)}`).then(setData).catch((e) => say("err", e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [status, q]);
  const c = data?.counts || {};
  return (
    <>
      <div className="a-head"><div><h1>Blog posts</h1><p>Drafts and AI drafts stay hidden until a publisher approves them.</p></div><a className="a-btn ai" href="/admin/posts/new">✦ New post</a></div>
      <Msg msg={msg} />
      <Tabs value={status} onChange={setStatus} tabs={[["", "All"], ["pending", `Pending review (${c.pending || 0})`], ["draft", `Drafts (${c.draft || 0})`], ["published", `Published (${c.published || 0})`]]} />
      <input className="a-in" placeholder="Search by title…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12, maxWidth: 360 }} />
      {!data ? <p>Loading…</p> : !data.posts.length ? (
        <div className="a-card"><p>No posts here. <a href="/admin/import">Import your WordPress posts</a> or <a href="/admin/posts/new">write a new one</a>.</p></div>
      ) : (
        <table className="a-table"><thead><tr><th>Title</th><th>Status</th><th>Category</th><th>Author</th><th>Published</th><th>Updated</th></tr></thead><tbody>
          {data.posts.map((p) => (
            <tr key={p.id}>
              <td><a href={`/admin/posts/${p.id}`}><b>{p.title}</b></a><div className="a-muted" style={{ fontSize: ".8rem" }}>/blog/{p.slug}</div></td>
              <td><Badge v={p.status} /> {p.source !== "manual" ? <Badge v={p.source} /> : null}</td>
              <td>{(p.categories || []).join(", ")}</td>
              <td>{p.author_name}</td>
              <td className="a-muted">{p.status === "published" ? fmtDate(p.published_at) : "—"}</td>
              <td className="a-muted">{fmtDate(p.updated_at)}</td>
            </tr>
          ))}
        </tbody></table>
      )}
    </>
  );
}

"use client";
import { useEffect, useMemo, useState } from "react";
import { api, fmtDate } from "./api";
import { Badge, Msg, useMsg, Tabs } from "./ui";

const DAYS = [["1", "Mon"], ["2", "Tue"], ["3", "Wed"], ["4", "Thu"], ["5", "Fri"], ["6", "Sat"], ["0", "Sun"]];
const when = (d) => new Date(d).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function PostsList() {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
  const [planOpen, setPlanOpen] = useState(false);
  const [msg, say] = useMsg();
  const load = () => api(`posts?status=${status}&q=${encodeURIComponent(q)}`).then(setData).catch((e) => say("err", e.message));
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [status, q]);
  useEffect(() => { setPicked([]); }, [status]);
  const c = data?.counts || {};
  const schedulable = (p) => p.status !== "published";
  const rows = data?.posts || [];
  const toggle = (id) => setPicked((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));
  const all = rows.filter(schedulable).map((p) => p.id);

  return (
    <>
      <div className="a-head">
        <div><h1>Blog posts</h1><p>Drafts and AI drafts stay hidden until a publisher approves them. A published post with a future date goes live by itself at that time.</p></div>
        <a className="a-btn ai" href="/admin/posts/new">✦ New post</a>
      </div>
      <Msg msg={msg} />
      <Tabs value={status} onChange={setStatus} tabs={[["", "All"], ["pending", `Pending review (${c.pending || 0})`], ["draft", `Drafts (${c.draft || 0})`], ["scheduled", `Scheduled (${c.scheduled || 0})`], ["published", `Published (${c.published || 0})`]]} />
      <div className="a-row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <input className="a-in" placeholder="Search by title…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 360 }} aria-label="Search posts" />
        {data?.canPublish ? (
          <button className="a-btn primary" disabled={!picked.length} onClick={() => setPlanOpen(true)}>Schedule selected{picked.length ? ` (${picked.length})` : ""}…</button>
        ) : <span className="a-muted" style={{ fontSize: 13 }}>Scheduling needs the publisher role.</span>}
      </div>
      {!data ? <p>Loading…</p> : !rows.length ? (
        <div className="a-card"><p>No posts here. <a href="/admin/posts/new">Write a new one</a>.</p></div>
      ) : (
        <table className="a-table"><thead><tr>
          {data.canPublish ? <th style={{ width: 28 }}><input type="checkbox" aria-label="Select all drafts on this list" checked={all.length > 0 && all.every((id) => picked.includes(id))} onChange={(e) => setPicked(e.target.checked ? all : [])} /></th> : null}
          <th>Title</th><th>Status</th><th>Category</th><th>Author</th><th>Goes live / published</th><th>Updated</th>
        </tr></thead><tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              {data.canPublish ? <td>{schedulable(p) ? <input type="checkbox" aria-label={`Select ${p.title}`} checked={picked.includes(p.id)} onChange={() => toggle(p.id)} /> : null}</td> : null}
              <td><a href={`/admin/posts/${p.id}`}><b>{p.title}</b></a><div className="a-muted" style={{ fontSize: ".8rem" }}>/blog/{p.slug}</div></td>
              <td>{p.status === "scheduled" ? <span className="a-badge pending">Scheduled</span> : <Badge v={p.status} />} {p.source !== "manual" ? <Badge v={p.source} /> : null}</td>
              <td>{(p.categories || []).join(", ")}</td>
              <td>{p.author_name}</td>
              <td className="a-muted">{p.status === "published" || p.status === "scheduled" ? (p.status === "scheduled" ? when(p.published_at) : fmtDate(p.published_at)) : "—"}</td>
              <td className="a-muted">{fmtDate(p.updated_at)}</td>
            </tr>
          ))}
        </tbody></table>
      )}
      {planOpen ? <SchedulePlanner posts={rows.filter((p) => picked.includes(p.id))} onClose={() => setPlanOpen(false)} onDone={() => { setPlanOpen(false); setPicked([]); load(); }} /> : null}
    </>
  );
}

/** Spread several posts over future dates (e.g. every Tue and Thu at 9:00), then publish each with its date. */
function SchedulePlanner({ posts, onClose, onDone }) {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [order, setOrder] = useState(posts.map((p) => p.id));
  const [start, setStart] = useState(tomorrow);
  const [time, setTime] = useState("09:00");
  const [mode, setMode] = useState("days");
  const [every, setEvery] = useState(7);
  const [weekdays, setWeekdays] = useState(["2", "4"]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState({});
  useEffect(() => { const k = (e) => e.key === "Escape" && !busy && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);

  const dates = useMemo(() => {
    const [h, m] = time.split(":").map(Number);
    const out = [];
    let d = new Date(`${start}T00:00:00`);
    d.setHours(h || 0, m || 0, 0, 0);
    if (mode === "days") { for (let i = 0; i < order.length; i++) { out.push(new Date(d)); d.setDate(d.getDate() + Number(every)); } }
    else if (weekdays.length) { for (let guard = 0; out.length < order.length && guard < 800; guard++) { if (weekdays.includes(String(d.getDay()))) out.push(new Date(d)); d.setDate(d.getDate() + 1); } }
    return out;
  }, [start, time, mode, every, weekdays, order.length]);
  const byId = Object.fromEntries(posts.map((p) => [p.id, p]));
  const past = dates.some((d) => d <= new Date());
  const move = (i, dir) => setOrder((o) => { const n = [...o]; const j = i + dir; if (j < 0 || j >= n.length) return o; [n[i], n[j]] = [n[j], n[i]]; return n; });

  async function run() {
    setBusy(true);
    const res = {};
    for (let i = 0; i < order.length; i++) {
      const id = order[i];
      try { await api(`posts/${id}`, { method: "PUT", data: { action: "publish", published_at: dates[i].toISOString() } }); res[id] = { ok: true }; }
      catch (e) { res[id] = { ok: false, error: e.message }; }
      setResults({ ...res });
    }
    setBusy(false);
    if (Object.values(res).every((r) => r.ok)) onDone();
  }
  const done = Object.keys(results).length === order.length && !busy;

  return (
    <div className="a-modal" role="dialog" aria-modal="true" aria-label="Schedule posts" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="a-card" style={{ maxWidth: 760, width: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><h2 style={{ margin: 0 }}>Schedule {order.length} post{order.length > 1 ? "s" : ""}</h2><button className="a-btn sm" disabled={busy} onClick={done ? onDone : onClose}>{done ? "Done" : "Close"}</button></div>
        <p className="a-muted">Each post goes live by itself at its time (your computer's time zone). Posts missing a required field, or written by Claude without a clinician's sign-off, are listed with what to fix; the others are still scheduled.</p>
        <div className="a-row" style={{ gap: 10, flexWrap: "wrap", alignItems: "end" }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>First post on<input className="a-in" type="date" min={new Date().toISOString().slice(0, 10)} value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>At<input className="a-in" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Then
            <select className="a-in" value={mode} onChange={(e) => setMode(e.target.value)}><option value="days">every few days</option><option value="weekdays">on chosen weekdays</option></select>
          </label>
          {mode === "days" ? (
            <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Every<select className="a-in" value={every} onChange={(e) => setEvery(Number(e.target.value))}>{[1, 2, 3, 4, 7, 14].map((n) => <option key={n} value={n}>{n === 1 ? "day" : n === 7 ? "week" : n === 14 ? "2 weeks" : `${n} days`}</option>)}</select></label>
          ) : (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="group" aria-label="Weekdays">{DAYS.map(([k, l]) => <label key={k} style={{ fontWeight: 400, fontSize: 13 }}><input type="checkbox" checked={weekdays.includes(k)} onChange={(e) => setWeekdays(e.target.checked ? [...weekdays, k] : weekdays.filter((x) => x !== k))} /> {l}</label>)}</div>
          )}
        </div>
        {past ? <p className="a-msg err" style={{ marginTop: 10 }}>The first date and time must be in the future.</p> : null}
        <table className="a-table" style={{ marginTop: 12 }}><thead><tr><th>Order</th><th>Post</th><th>Goes live</th><th></th></tr></thead><tbody>
          {order.map((id, i) => (
            <tr key={id}>
              <td style={{ whiteSpace: "nowrap" }}><button className="a-btn sm" aria-label="Move up" disabled={busy || i === 0} onClick={() => move(i, -1)}>↑</button> <button className="a-btn sm" aria-label="Move down" disabled={busy || i === order.length - 1} onClick={() => move(i, 1)}>↓</button></td>
              <td>{byId[id]?.title}</td>
              <td className="a-muted" style={{ whiteSpace: "nowrap" }}>{dates[i] ? when(dates[i]) : "—"}</td>
              <td style={{ fontSize: 12.5 }}>{results[id] ? (results[id].ok ? <span className="a-badge ok">Scheduled</span> : <span style={{ color: "#B91C1C" }}>{results[id].error}</span>) : null}</td>
            </tr>
          ))}
        </tbody></table>
        <button className="a-btn primary" style={{ marginTop: 12 }} disabled={busy || past || dates.length < order.length || done} onClick={run}>{busy ? "Scheduling…" : `Schedule ${order.length} post${order.length > 1 ? "s" : ""}`}</button>
      </div>
    </div>
  );
}

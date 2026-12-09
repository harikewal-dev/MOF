"use client";
import { useEffect, useRef, useState } from "react";
import { api, fmtDate } from "./api";
import { Msg, useMsg } from "./ui";
import { uploadFile } from "./uploadFile";
import { ACCEPT, FILE_KINDS, formatSize } from "@/lib/files";

const ICON = { document: "📄", video: "🎬", audio: "🎧", other: "📎" };
const EXT_LABEL = (name) => (String(name).split(".").pop() || "").toUpperCase().slice(0, 5);

/** Files & media: upload images, PDFs, Office files, videos and audio, then copy a link to use anywhere on the site. */
export default function MediaLibrary() {
  const [files, setFiles] = useState(null);
  const [blob, setBlob] = useState(true);
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [queue, setQueue] = useState([]);
  const [drag, setDrag] = useState(false);
  const [copied, setCopied] = useState(null);
  const [msg, say] = useMsg();
  const input = useRef(null);

  const load = () => api(`media?kind=${kind}&q=${encodeURIComponent(q)}`).then((d) => { setFiles(d.files); setBlob(d.blob); }).catch((e) => say("err", e.message));
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [kind, q]);

  async function add(list) {
    const items = [...list].map((f, i) => ({ id: `${Date.now()}-${i}`, name: f.name, pct: 0, err: "", file: f }));
    setQueue((x) => [...items, ...x]);
    let ok = 0;
    for (const it of items) {
      try {
        await uploadFile(it.file, (pct) => setQueue((x) => x.map((y) => (y.id === it.id ? { ...y, pct } : y))));
        setQueue((x) => x.filter((y) => y.id !== it.id));
        ok++;
      } catch (e) {
        setQueue((x) => x.map((y) => (y.id === it.id ? { ...y, err: e.message } : y)));
      }
    }
    if (ok) { say("ok", `${ok} file${ok > 1 ? "s" : ""} uploaded. Use "Copy link" to add them to a page, blog post or button.`); load(); }
  }

  async function copy(f) {
    try { await navigator.clipboard.writeText(f.url); } catch { window.prompt("Copy this link:", f.url); }
    setCopied(f.id);
    setTimeout(() => setCopied(null), 1800);
  }

  async function rename(f) {
    const title = window.prompt("Name shown in the library:", f.title || f.filename);
    if (title == null) return;
    try { await api("media", { method: "PUT", data: { id: f.id, title } }); load(); } catch (e) { say("err", e.message); }
  }

  async function remove(f) {
    if (!window.confirm(`Delete "${f.title || f.filename}" for good?\n\nThis can't be undone. Any page, blog post or button that links to it will show a broken link or missing image.`)) return;
    try { await api(`media?id=${f.id}`, { method: "DELETE" }); say("ok", "File deleted."); load(); } catch (e) { say("err", e.message); }
  }

  return (
    <>
      <div className="a-head">
        <div>
          <h1>Files & media</h1>
          <p>Upload images, PDFs, Word, Excel and PowerPoint files, videos and audio. Copy a file's link to use it in a page, a blog post, a button or the header and footer.</p>
        </div>
        <button className="a-btn primary" onClick={() => input.current?.click()} disabled={!blob}>Upload files</button>
      </div>
      <Msg msg={msg} />
      {!blob ? <div className="a-msg warn">Uploads are off: connect a Vercel Blob store (Vercel → Storage → Blob) to this project, then redeploy.</div> : null}

      <div
        className={`a-drop ${drag ? "on" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (blob && e.dataTransfer.files?.length) add(e.dataTransfer.files); }}
        onClick={() => blob && input.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && blob) input.current?.click(); }}
      >
        <b>Drag files here or click to choose</b>
        <span>{FILE_KINDS.map((k) => `${k.label} up to ${formatSize(k.max)}`).join(" · ")}</span>
        <input ref={input} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { if (e.target.files?.length) add(e.target.files); e.target.value = ""; }} />
      </div>

      {queue.length ? (
        <div className="a-card" style={{ marginBottom: 14 }}>
          {queue.map((it) => (
            <div key={it.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "4px 0" }}>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.name}</span>
              {it.err ? <span className="a-msg err" style={{ margin: 0, padding: "4px 8px" }}>{it.err}</span> : <span className="a-bar"><i style={{ width: `${it.pct}%` }} /></span>}
              {it.err ? <button className="a-btn sm" onClick={() => setQueue((x) => x.filter((y) => y.id !== it.id))}>Dismiss</button> : <span className="a-muted">{it.pct}%</span>}
            </div>
          ))}
        </div>
      ) : null}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", margin: "6px 0 12px" }}>
        {[["", "All"], ...FILE_KINDS.map((k) => [k.kind, k.label])].map(([k, l]) => (
          <button key={k || "all"} className={`a-btn sm ${kind === k ? "primary" : ""}`} onClick={() => setKind(k)}>{l}</button>
        ))}
        <input className="a-in" style={{ maxWidth: 260, marginLeft: "auto" }} placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {files === null ? <p>Loading…</p> : !files.length ? <p className="a-muted">No files yet.</p> : (
        <div className="a-media">
          {files.map((f) => (
            <div key={f.id} className="a-mcard">
              <a className="a-mprev" href={f.url} target="_blank" rel="noopener" title="Open">
                {f.kind === "image" ? <img src={f.url} alt="" loading="lazy" /> : f.kind === "video" ? <video src={f.url} muted preload="metadata" /> : <span><em>{ICON[f.kind] || ICON.other}</em>{EXT_LABEL(f.filename || f.url)}</span>}
              </a>
              <div className="a-minfo">
                <b title={f.filename}>{f.title || f.filename || "Untitled"}</b>
                <span className="a-muted">{[formatSize(f.size), fmtDate(f.created_at), f.fromWordPress ? "from WordPress" : f.uploaded_by].filter(Boolean).join(" · ")}</span>
              </div>
              <div className="a-mact">
                <button className="a-btn sm primary" onClick={() => copy(f)}>{copied === f.id ? "Copied ✓" : "Copy link"}</button>
                <button className="a-btn sm" onClick={() => rename(f)}>Rename</button>
                <button className="a-btn sm" onClick={() => remove(f)} title="Delete for good">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="a-card" style={{ marginTop: 18, maxWidth: 820 }}>
        <b>Using a file on the website</b>
        <ul style={{ margin: "8px 0 0", paddingLeft: 18, lineHeight: 1.7 }}>
          <li><b>Blog post image:</b> in the post editor, upload it as the featured image, or paste the link.</li>
          <li><b>Download button or link</b> (brochure, price sheet, form): copy the link, then in <a href="/admin/pages">Pages</a> ask Claude: <i>"Add a 'Download our brochure' button that links to &lt;paste link&gt;"</i>, or paste it into a link in the page editor.</li>
          <li><b>Header & footer:</b> paste the link into any menu or footer link.</li>
        </ul>
        <p className="a-muted" style={{ fontSize: ".85rem", marginBottom: 0 }}>Links are public: anyone with a link can open the file. Don't upload anything with patient information (PHI) or other private data.</p>
      </div>
    </>
  );
}

"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg } from "./ui";

/**
 * Copy an existing website into the platform exactly as it is: same pages, same addresses, same look.
 * One page per request with progress, so a large site never hits a time limit.
 */
export default function SiteImport() {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [rows, setRows] = useState([]);
  const [siteId, setSiteId] = useState(null);
  const [state, setState] = useState("");
  const [msg, say] = useMsg();
  // "Update from original site" in the Websites list opens this page with the address filled in.
  useEffect(() => { const u = new URLSearchParams(window.location.search).get("url"); if (u) setUrl(u); }, []);
  const set = (path, patch) => setRows((r) => r.map((x) => (x.path === path ? { ...x, ...patch } : x)));

  async function start(e) {
    e.preventDefault();
    setState("scan");
    say("info", "Reading the website's page list…");
    try {
      const r = await api("import-site", { method: "POST", data: { step: "start", url, name } });
      setSiteId(r.siteId);
      const list = r.paths.map((p) => ({ path: p, state: "wait" }));
      setRows(list);
      setState("pages");
      say("info", r.updated ? `This website was imported before as "${r.name}". Updating that site with ${list.length} pages (existing pages are replaced, nothing is duplicated). Keep this tab open.` : `Found ${list.length} pages. Copying them with their images, styles and scripts. Keep this tab open.`);
      await runAll(r.siteId, list);
    } catch (x) { say("err", x.message); setState(""); }
  }

  async function one(id, path) {
    set(path, { state: "run", note: "" });
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const r = await api("import-site", { method: "POST", data: { step: "page", siteId: id, path } });
        set(path, { state: "done", note: `${r.copied} files${r.failed ? `, ${r.failed} missing` : ""}${r.forms ? ` · ${r.forms} form${r.forms > 1 ? "s" : ""} connected` : ""}` });
        return true;
      } catch (x) { if (attempt === 2) { set(path, { state: "fail", note: x.message }); return false; } }
    }
  }

  async function runAll(id, list) {
    let failed = 0;
    // Two at a time: faster, and gentle on the old server.
    const queue = [...list];
    await Promise.all([0, 1].map(async () => { while (queue.length) { const r = queue.shift(); if (!(await one(id, r.path))) failed++; } }));
    await api("import-site", { method: "POST", data: { step: "finish", siteId: id } }).catch(() => {});
    await api("sites/select", { method: "POST", data: { id } }).catch(() => {});
    setState("done");
    say(failed ? "warn" : "ok", failed ? `Imported, but ${failed} page${failed > 1 ? "s" : ""} failed. Use "Try again" next to them.` : "The website is copied. Preview it, then connect the domain when you're ready to switch.");
  }

  const done = rows.filter((r) => r.state === "done").length;
  return (
    <>
      <div className="a-head"><div><a href="/admin/sites">← Websites</a><h1>Import an existing website</h1><p>Copies a website exactly as it is (every page at the same address, with its design, images, scripts and forms) so it can run from this platform. Works best with WordPress sites.</p></div></div>
      <Msg msg={msg} />
      {!state ? (
        <form className="a-card" style={{ maxWidth: 760 }} onSubmit={start}>
          <Field label="Website address"><input required value={url} placeholder="https://www.ahcsleepcenter.com" onChange={(e) => setUrl(e.target.value)} /></Field>
          <Field label="Name in the dashboard" hint="(optional)"><input value={name} placeholder="AHC Sleep Center" onChange={(e) => setName(e.target.value)} /></Field>
          <p className="a-muted" style={{ fontSize: ".88rem" }}>The current website stays online and unchanged. The copy appears here as a draft; visitors keep seeing the old site until the domain's DNS points to this platform. Importing the same website again updates its existing copy instead of making a second one.</p>
          <button className="a-btn primary">Import website</button>
        </form>
      ) : (
        <div className="a-card">
          <div className="a-row" style={{ justifyContent: "space-between" }}>
            <h3 style={{ margin: 0 }}>{rows.length ? `${done} of ${rows.length} pages` : "Reading…"}</h3>
            {state === "done" && siteId ? (
              <div className="a-row">
                <a className="a-btn primary" href={`/api/admin/sites/preview?id=${siteId}`} target="_blank" rel="noopener">Preview ↗</a>
                <a className="a-btn" href="/admin/pages">Pages</a>
                <a className="a-btn" href="/admin/sites">Connect the domain</a>
              </div>
            ) : null}
          </div>
          {rows.length ? <div className="a-bar" style={{ width: "100%", margin: "10px 0" }}><i style={{ width: `${Math.round((done / rows.length) * 100)}%` }} /></div> : null}
          <ol className="a-steps" style={{ maxHeight: 460, overflowY: "auto" }}>
            {rows.map((r) => (
              <li key={r.path} className={r.state}>
                <span>{r.state === "done" ? "✓" : r.state === "run" ? "…" : r.state === "fail" ? "!" : "·"}</span>
                <div><code>{r.path}</code>{r.note ? <div className="a-muted" style={{ fontSize: ".8rem" }}>{r.note}</div> : null}</div>
                {r.state === "fail" && state === "done" ? <button className="a-btn sm" onClick={() => one(siteId, r.path)}>Try again</button> : null}
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}

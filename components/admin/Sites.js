"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg } from "./ui";

const STATUS = { live: ["ok", "Live"], draft: ["warn", "Draft · preview only"], archived: ["", "Archived"] };
const START = [
  ["blank", "Its own design", "A clean starting design with Home, About, Contact and 404 pages. Change the look in Design, or ask Claude."],
  ["mof", "Medical Office Force design, empty", "Same look, menu and footer as MOF, with a blank home page."],
  ["copy-pages", "Copy of the MOF site", "Same look plus a draft copy of every MOF page, ready to rewrite. Good for a staging copy."],
];

/** All websites run from this dashboard (MOF team only). */
export default function Sites() {
  const [sites, setSites] = useState(null);
  const [form, setForm] = useState(null);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, say] = useMsg();
  const load = () => api("sites").then((d) => setSites(d.sites)).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await api("sites", { method: "POST", data: form });
      await api("sites/select", { method: "POST", data: { id } });
      say("ok", `${form.name} created. The dashboard has switched to it: edit its pages, then preview it.`);
      setForm(null);
      window.location.href = "/admin/sites/";
    } catch (x) { say("err", x.message); } finally { setBusy(false); }
  }
  async function save(s) {
    setBusy(true);
    try { await api(`sites/${s.id}`, { method: "PUT", data: { name: edit.name, domains: edit.domains, status: edit.status, about: edit.about } }); setEdit(null); say("ok", "Saved."); load(); }
    catch (x) { say("err", x.message); } finally { setBusy(false); }
  }
  async function open(s) {
    await api("sites/select", { method: "POST", data: { id: s.id } });
    window.location.href = "/admin/";
  }

  return (
    <>
      <div className="a-head">
        <div><h1>Sites</h1><p>Every website run from this dashboard. Each has its own pages, blog, design, files, leads, redirects and settings, and shows only on its own domain.</p></div>
        <button className="a-btn primary" onClick={() => setForm({ name: "", domains: "", start: "blank", brand: "#0f766e" })}>+ New site</button>
      </div>
      <Msg msg={msg} />

      {form ? (
        <form className="a-card" style={{ maxWidth: 820 }} onSubmit={create}>
          <h3>New website</h3>
          <div className="a-grid a-g2">
            <Field label="Name"><input required value={form.name} placeholder="Smith Family Medicine" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Domain" hint="(optional now; add it when DNS is ready)"><input value={form.domains} placeholder="www.smithfamilymed.com" onChange={(e) => setForm({ ...form, domains: e.target.value })} /></Field>
          </div>
          <Field label="Start from">
            {START.map(([k, l, d]) => (
              <label key={k} style={{ display: "block", fontWeight: 400, margin: "6px 0" }}>
                <input type="radio" checked={form.start === k} onChange={() => setForm({ ...form, start: k })} /> <b>{l}</b>. <span className="a-muted">{d}</span>
              </label>
            ))}
          </Field>
          {form.start === "blank" ? <Field label="Brand color"><input type="color" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} style={{ width: 80, height: 40, padding: 2 }} /></Field> : null}
          <div className="a-row"><button className="a-btn primary" disabled={busy}>{busy ? "Creating…" : "Create site"}</button><button type="button" className="a-btn" onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      ) : null}

      <div className="a-card" style={{ overflowX: "auto" }}>
        {!sites ? <p>Loading…</p> : (
          <table className="a-table">
            <thead><tr><th>Site</th><th>Live address</th><th>Other domains</th><th>Design</th><th>Pages</th><th>Leads (30 days)</th><th>Client logins</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {sites.map((s) => edit?.id === s.id ? (
                <tr key={s.id}>
                  <td colSpan={9}>
                    <div className="a-grid a-g2">
                      <Field label="Name"><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
                      <Field label="Domains" hint="(first = live address; one per line)"><textarea rows={3} value={edit.domains} disabled={s.is_default} onChange={(e) => setEdit({ ...edit, domains: e.target.value })} /></Field>
                    </div>
                    {!s.is_default ? (
                      <Field label="Status">
                        <select className="a-in" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                          <option value="draft">Draft: only team members can preview it</option>
                          <option value="live">Live: shown on its domain, open to search engines</option>
                          <option value="archived">Archived: hidden everywhere, content kept</option>
                        </select>
                      </Field>
                    ) : <p className="a-muted">Medical Office Force is the main site. Its address comes from SITE_URL in Vercel and search engines are controlled by SITE_INDEXABLE.</p>}
                    <Field label="About this business" hint="(Claude uses this when writing for the site)"><textarea rows={2} value={edit.about} onChange={(e) => setEdit({ ...edit, about: e.target.value })} /></Field>
                    <div className="a-row"><button className="a-btn primary" disabled={busy} onClick={() => save(s)}>Save</button><button className="a-btn" onClick={() => setEdit(null)}>Cancel</button></div>
                  </td>
                </tr>
              ) : (
                <tr key={s.id}>
                  <td><b>{s.name}</b>{s.is_default ? <span className="a-muted"> (main)</span> : null}<div className="a-muted">{s.slug}</div></td>
                  <td>{s.is_default ? <span className="a-muted">SITE_URL</span> : s.domains?.[0] ? <a href={`https://${s.domains[0]}/`} target="_blank" rel="noopener">{s.domains[0]}</a> : <span className="a-muted">none yet</span>}</td>
                  <td className="a-muted">{(s.domains || []).slice(1).join(", ") || "none"}</td>
                  <td>{s.theme?.mode === "custom" ? "Own design" : "MOF design"}</td>
                  <td>{s.pages}</td>
                  <td>{s.leads30}</td>
                  <td>{s.client_logins}</td>
                  <td><span className={`a-badge ${STATUS[s.status]?.[0] || ""}`}>{STATUS[s.status]?.[1] || s.status}</span></td>
                  <td>
                    <div className="a-row" style={{ flexWrap: "nowrap" }}>
                      <button className="a-btn sm primary" onClick={() => open(s)}>Manage</button>
                      {!s.is_default ? <a className="a-btn sm" href={`/api/admin/sites/preview?id=${s.id}`} target="_blank" rel="noopener">Preview</a> : null}
                      <button className="a-btn sm" onClick={() => setEdit({ id: s.id, name: s.name, domains: (s.domains || []).join("\n"), status: s.status, about: s.theme?.about || "" })}>Settings</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="a-card" style={{ maxWidth: 900 }}>
        <h3>Putting a site on its own domain</h3>
        <ol style={{ lineHeight: 1.8, paddingLeft: 20 }}>
          <li>Here: <b>Settings</b> on the site → add its domain (for example <code>www.smithfamilymed.com</code>, and <code>smithfamilymed.com</code> on a second line).</li>
          <li>In Vercel: project <b>MOF</b> → Settings → <b>Domains</b> → add the same domains. Vercel shows the DNS records to set.</li>
          <li>At the domain registrar (GoDaddy, Namecheap…): add those DNS records. Vercel turns on HTTPS by itself once they work.</li>
          <li>Here: set the site's status to <b>Live</b>. Until then only signed-in team members can see it, using <b>Preview</b>.</li>
        </ol>
        <p className="a-muted">Client logins: <a href="/admin/users">Users</a> → add a user → "Only these sites". They sign in at this dashboard's address and only ever see their own site.</p>
      </div>
    </>
  );
}

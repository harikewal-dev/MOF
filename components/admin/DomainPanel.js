"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg } from "./ui";

/** Connect a domain to a site: adds it (and the www / bare redirect) to Vercel and shows the DNS records to set. */
export default function DomainPanel({ site, onClose }) {
  const [st, setSt] = useState(null);
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState("");
  const [msg, say] = useMsg();

  const check = async () => {
    setBusy("check");
    try { setSt(await api(`sites/${site.id}/domain`)); } catch (e) { say("err", e.message); } finally { setBusy(""); }
  };
  useEffect(() => { check(); }, []);

  async function connect(e) {
    e.preventDefault();
    setBusy("connect");
    try {
      const r = await api(`sites/${site.id}/domain`, { method: "POST", data: { action: "connect", domain } });
      say("ok", r.aws ? "HTTPS certificate requested from AWS. Now set the DNS records below at the domain registrar." : r.vercel ? "Domain added to Vercel. Now set the DNS records below at the domain registrar." : "Domain saved. Hosting isn't connected yet (Settings → Hosting), so the domain must be added by hand.");
      setDomain("");
      await check();
    } catch (x) { say("err", x.message); } finally { setBusy(""); }
  }
  async function recheck() {
    setBusy("check");
    try { await api(`sites/${site.id}/domain`, { method: "POST", data: { action: "recheck" } }); } catch {}
    await check();
  }
  async function sync() {
    setBusy("sync");
    try { await api(`sites/${site.id}/domain`, { method: "POST", data: { action: "sync" } }); say("ok", "Added to Vercel."); await check(); } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function remove(name) {
    if (!confirm(`Disconnect ${name} from ${site.name}? The site stops showing on that address.`)) return;
    setBusy("remove");
    try { await api(`sites/${site.id}/domain`, { method: "POST", data: { action: "remove", domain: name } }); await check(); } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function goLive() {
    try { await api(`sites/${site.id}`, { method: "PUT", data: { status: "live" } }); say("ok", `${site.name} is live on its domain.`); } catch (e) { say("err", e.message); }
  }
  const copy = async (v) => { try { await navigator.clipboard.writeText(v); setCopied(v); setTimeout(() => setCopied(""), 1500); } catch { prompt("Copy:", v); } };

  const domains = st?.domains || [];
  const records = [...(st?.records || [])];
  for (const d of domains) for (const r of d.records || []) if (!records.some((x) => x.type === r.type && x.name === r.name && x.value === r.value)) records.push({ ...r, domain: d.name });

  return (
    <div className="a-modal" role="dialog" aria-modal="true" aria-label={`Domain for ${site.name}`}>
      <div className="a-card" style={{ maxWidth: 820 }}>
        <div className="a-row" style={{ justifyContent: "space-between" }}><h3 style={{ margin: 0 }}>Domain: {site.name}</h3><button className="a-btn sm" onClick={onClose}>Close</button></div>
        <Msg msg={msg} />
        {st && !st.connected ? (
          st.provider === "aws"
            ? <div className="a-msg warn">AWS hosting settings are missing on the server (AWS_REGION, AWS_ALB_LISTENER_ARN, AWS_APP_HOSTNAME). See Settings → Hosting.</div>
            : <div className="a-msg warn">Vercel isn't connected, so domains must be added in Vercel by hand. A team admin can connect it once in <a href="/admin/settings">Settings → Hosting</a>; after that, this button does everything.</div>
        ) : null}
        {st?.provider === "aws" && st.connected ? <p className="a-muted" style={{ fontSize: ".85rem" }}>HTTPS certificate: <b>{st.certificate === "ISSUED" ? "issued" : st.certificate === "PENDING_VALIDATION" ? "waiting for the ownership record" : st.certificate?.toLowerCase()}</b></p> : null}

        <form onSubmit={connect} className="a-row" style={{ alignItems: "flex-end", margin: "12px 0" }}>
          <div style={{ flex: 1 }}><Field label="Connect a domain" hint="(we add both www and the bare domain; the bare one redirects)"><input value={domain} placeholder="www.athensheartcenter.com" onChange={(e) => setDomain(e.target.value)} /></Field></div>
          <button className="a-btn primary" disabled={!!busy || !domain.trim()} style={{ marginBottom: 14 }}>{busy === "connect" ? "Connecting…" : "Connect"}</button>
        </form>

        {domains.length ? (
          <>
            <table className="a-table">
              <thead><tr><th>Domain</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {domains.map((d, i) => (
                  <tr key={d.name}>
                    <td><b>{d.name}</b>{i === 0 ? <span className="a-muted"> · main address</span> : d.redirect ? <span className="a-muted"> · redirects to {d.redirect}</span> : null}</td>
                    <td>{!st.connected ? <span className="a-muted">unknown</span> : d.ready ? <span className="a-badge ok">Working</span> : !d.added ? <span className="a-badge err">{st.provider === "aws" ? "No certificate yet" : "Not in Vercel"}</span> : !d.verified ? <span className="a-badge warn">Needs ownership record</span> : <span className="a-badge warn">Waiting for DNS</span>}</td>
                    <td><button className="a-btn sm" disabled={!!busy} onClick={() => remove(d.name)}>Disconnect</button></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {st.connected && records.length && !st.ready ? (
              <>
                <h4 style={{ margin: "16px 0 6px" }}>Set these records at the domain registrar</h4>
                <p className="a-muted" style={{ marginTop: 0, fontSize: ".88rem" }}>In GoDaddy, Namecheap, Google Domains, Cloudflare etc., open the domain's DNS settings and add (or edit) these. Remove any other A or CNAME record with the same name. Changes usually work within an hour, sometimes up to 48 hours. In Cloudflare, set the record to "DNS only" (grey cloud).</p>
                <table className="a-table">
                  <thead><tr><th>Type</th><th>Name / Host</th><th>Value / Points to</th><th></th></tr></thead>
                  <tbody>
                    {records.map((r) => (
                      <tr key={r.type + r.name + r.value}>
                        <td><b>{r.type}</b></td>
                        <td><code>{r.name}</code></td>
                        <td><code style={{ wordBreak: "break-all" }}>{r.value}</code>{r.note ? <div className="a-muted" style={{ fontSize: ".78rem" }}>{r.note}</div> : null}</td>
                        <td><button className="a-btn sm" onClick={() => copy(r.value)}>{copied === r.value ? "Copied ✓" : "Copy"}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : null}

            <div className="a-row" style={{ marginTop: 14 }}>
              {st.connected && domains.some((d) => !d.added) ? <button className="a-btn primary" disabled={!!busy} onClick={sync}>{busy === "sync" ? "Adding…" : st.provider === "aws" ? "Request the HTTPS certificate" : "Add missing domains to Vercel"}</button> : null}
              <button className="a-btn" disabled={!!busy} onClick={recheck}>{busy === "check" ? "Checking…" : "Check again"}</button>
              {st.ready ? <button className="a-btn primary" onClick={goLive}>Make the site live</button> : null}
              {st.ready ? <span className="a-badge ok">Everything works. HTTPS is set up automatically.</span> : null}
            </div>
          </>
        ) : !st ? <p>Checking…</p> : <p className="a-muted">No domain yet.</p>}
      </div>
    </div>
  );
}

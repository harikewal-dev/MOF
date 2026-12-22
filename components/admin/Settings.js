"use client";
import { useEffect, useState } from "react";
import { uploadFile } from "./uploadFile";
import { api } from "./api";
import { Field, Msg, useMsg, Tabs } from "./ui";

export default function Settings() {
  const [ctx, setCtx] = useState(null);
  const [tab, setTab] = useState("");
  useEffect(() => { api("design").then((d) => { setCtx(d); setTab(d.canEditCode ? "ai" : "tracking"); }).catch(() => { setCtx({ canEditCode: false, site: {} }); setTab("tracking"); }); }, []);
  if (!ctx) return <p>Loading…</p>;
  const team = ctx.canEditCode;
  const mofLook = ctx.site?.mode !== "custom";
  const tabs = [team && ["ai", "Claude AI"], team && ["hosting", "Hosting (Vercel)"], team && ["dbcopy", "Database copy"], team && ["compliance", "Compliance"], ["monday", "monday.com CRM"], mofLook && ["guide", "Welcome guide"], mofLook && ["daisy", "Daisy voice widget"], ["branding", "Site icon (favicon)"], ["tracking", "Tracking & verification"], ["seo", "Search engines"]].filter(Boolean);
  return (
    <>
      <div className="a-head"><div><h1>Settings</h1><p>Claude AI, tracking codes and search engine settings. Admins only.</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === "ai" ? <AiSettings /> : tab === "hosting" ? <HostingSettings /> : tab === "dbcopy" ? <DatabaseCopy /> : tab === "compliance" ? <ComplianceSettings /> : tab === "monday" ? <MondaySettings /> : tab === "daisy" ? <DaisySettings /> : tab === "guide" ? <GuideSettings /> : tab === "branding" ? <BrandingSettings /> : tab === "tracking" ? <TrackingSettings /> : <SeoSettings />}
    </>
  );
}

function HostingSettings() {
  const [v, setV] = useState(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, say] = useMsg();
  const load = () => api("hosting").then(setV).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);
  if (!v) return <p>Loading…</p>;
  if (v.provider === "aws") {
    return (
      <div className="a-card" style={{ maxWidth: 760, width: "100%", height: "min(80vh, 720px)" }}>
        <p>Hosting: <b>Amazon Web Services</b>. Connecting a domain requests its HTTPS certificate from AWS Certificate Manager and adds it to the load balancer automatically, using the server's AWS role (no keys are stored here).</p>
        <p>Status: {v.connected ? <span className="a-badge ok">Ready</span> : <span className="a-badge warn">Missing settings</span>}</p>
        <table className="a-table"><tbody>
          <tr><td>Region</td><td><code>{v.region || "AWS_REGION not set"}</code></td></tr>
          <tr><td>Client domains point to</td><td><code>{v.appHost || "AWS_APP_HOSTNAME not set"}</code></td></tr>
          <tr><td>HTTPS listener</td><td><code>{v.listener || "AWS_ALB_LISTENER_ARN not set"}</code></td></tr>
          <tr><td>Static IPs for bare domains</td><td>{v.apexIps?.length ? v.apexIps.join(", ") : <span className="a-muted">none (bare domains forward to www)</span>}</td></tr>
        </tbody></table>
        <p className="a-muted" style={{ fontSize: ".85rem" }}>These come from the server's environment variables. See docs/AWS-DEPLOY.md.</p>
      </div>
    );
  }
  async function save(disconnect) {
    setBusy(true);
    try {
      const r = await api("hosting", { method: "PUT", data: { project: v.project, teamId: v.teamId, token, disconnect } });
      setToken("");
      say("ok", disconnect ? "Disconnected." : r.project ? `Connected to the Vercel project "${r.project.name}". New domains can now be connected from the Websites page.` : "Saved.");
      load();
    } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  return (
    <div className="a-card" style={{ maxWidth: 760 }}>
      <Msg msg={msg} />
      <p>With Vercel connected, <b>Websites → Connect domain</b> adds each client domain to this project for you and shows the exact DNS records to send the client. No one needs to open Vercel.</p>
      <p>Status: {v.connected ? <span className="a-badge ok">Connected ({v.source === "environment" ? "from Vercel environment variables" : "saved here"})</span> : <span className="a-badge warn">Not connected</span>}</p>
      <Field label="Vercel access token" hint="(Vercel → Account Settings → Tokens → Create; scope: your team; paste it here yourself)"><input type="password" autoComplete="off" value={token} placeholder={v.connected ? "•••••••• saved. Paste a new one to replace it" : "Paste the token"} onChange={(e) => setToken(e.target.value)} /></Field>
      <div className="a-grid a-g2">
        <Field label="Project name or ID" hint="(the project this site runs on, e.g. mof)"><input value={v.project || ""} onChange={(e) => setV({ ...v, project: e.target.value })} /></Field>
        <Field label="Team ID" hint="(Vercel → Team Settings → General → Team ID; leave empty for a personal account)"><input value={v.teamId || ""} onChange={(e) => setV({ ...v, teamId: e.target.value })} /></Field>
      </div>
      <div className="a-row"><button className="a-btn primary" disabled={busy} onClick={() => save(false)}>{busy ? "Checking…" : "Save and test"}</button>{v.connected && v.source === "dashboard" ? <button className="a-btn" disabled={busy} onClick={() => save(true)}>Disconnect</button> : null}</div>
      <p className="a-muted" style={{ fontSize: ".85rem" }}>The token is stored encrypted. It's only used to add, check and remove domains on this one project.</p>
    </div>
  );
}

function AiSettings() {
  const [v, setV] = useState(null);
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState(false);
  const load = () => api("settings/ai").then((d) => { setV(d.value); setModel(d.value.model || ""); }).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);
  async function test(useNew) {
    setBusy(true); say("info", "Testing the connection…");
    try { const out = await api("ai/test", { method: "POST", data: useNew ? { apiKey: key, model: model || undefined } : { model: model || undefined } }); say("ok", `Connected to ${out.model}. Claude replied: “${out.reply.trim()}”`); } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  async function save(disconnect) {
    setBusy(true);
    try { await api("settings/ai", { method: "PUT", data: disconnect ? { disconnect: true, model } : { apiKey: key, model } }); setKey(""); say("ok", disconnect ? "Disconnected." : "Saved."); load(); } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  if (!v) return <><Msg msg={msg} /><p>Loading…</p></>;
  return (
    <div className="a-grid a-g2">
      <div className="a-card a-ai">
        <h2>✦ Connect Claude</h2>
        <Msg msg={msg} />
        {v.provider === "bedrock" ? (
          <>
            <p>Claude runs through <b>Amazon Bedrock</b> in your AWS account (covered by the AWS BAA). No key is stored: the server's AWS role is used.</p>
            <p>Model: <code>{v.model || "not set (BEDROCK_MODEL_ID)"}</code></p>
            <button className="a-btn ai" disabled={busy || !v.connected} onClick={() => test(false)}>Test connection</button>
          </>
        ) : null}
        {v.provider === "bedrock" ? null : <>
        <p>Status: <b>{v.connected ? `Connected (key from ${v.keySource})` : "Not connected"}</b></p>
        <Field label="Anthropic API key" hint="(stored encrypted; never shown again)"><input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={v.connected ? "Enter a new key to replace the current one" : "sk-ant-…"} /></Field>
        <Field label="Model" hint={`(leave empty for ${v.defaultModel})`}><input value={model} onChange={(e) => setModel(e.target.value)} placeholder={v.defaultModel} /></Field>
        <div className="a-row">
          <button className="a-btn ai" disabled={busy || (!key && !v.connected)} onClick={() => test(!!key)}>Test connection</button>
          <button className="a-btn primary" disabled={busy || (!key && !model && !v.connected)} onClick={() => save(false)}>Save</button>
          {v.keySource === "dashboard" ? <button className="a-btn danger" disabled={busy} onClick={() => save(true)}>Disconnect</button> : null}
        </div>
        </>}
      </div>
      <div className="a-card">
        <h3>What Claude can do here</h3>
        <ul>
          <li><b>Pages:</b> open any page and ask Claude to rewrite, restyle or add sections. You review the proposal before it goes live.</li>
          <li><b>Blog:</b> generate full drafts from a topic and keywords, or revise a post. Drafts need a publisher's approval.</li>
        </ul>
        <p className="a-muted">Get a key at console.anthropic.com → API keys. Usage is billed to that Anthropic account. Do not paste patient information into Claude prompts.</p>
      </div>
    </div>
  );
}

function useSetting(key) {
  const [v, setV] = useState(null);
  const [env, setEnv] = useState({});
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`settings/${key}`).then((d) => { setV(d.value); setEnv(d.env || {}); }).catch((e) => say("err", e.message)); }, [key]);
  async function save() {
    setBusy(true);
    try { await api(`settings/${key}`, { method: "PUT", data: v }); say("ok", "Saved."); } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  return { v, setV, env, msg, save, busy };
}

function TrackingSettings() {
  const { v, setV, msg, save, busy } = useSetting("tracking");
  if (!v) return <p>Loading…</p>;
  const f = (k, label, ph, hint) => <Field label={label} hint={hint}><input value={v[k] || ""} placeholder={ph} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>;
  return (
    <>
      <Msg msg={msg} />
      <div className="a-grid a-g2">
        <div className="a-card">
          <h3>Analytics and ads</h3>
          {f("gtmId", "Google Tag Manager ID", "GTM-P89W89LC", "(live site uses GTM-P89W89LC)")}
          {f("ga4Id", "GA4 measurement ID", "G-HTMY53C3S8", "(skip if GA4 runs inside GTM)")}
          {f("googleAdsId", "Google Ads ID", "AW-482097239")}
          {f("metaPixelId", "Meta Pixel ID", "digits only")}
          {f("clarityId", "Microsoft Clarity ID", "wnc7u3vybr")}
          {f("cookieyesSrc", "CookieYes script URL", "https://cdn-cookieyes.com/client_data/…/script.js")}
          <label style={{ display: "block", margin: "6px 0" }}><input type="checkbox" checked={v.consentMode !== false} onChange={(e) => setV({ ...v, consentMode: e.target.checked })} /> Google consent mode: analytics and ad cookies wait for the visitor's cookie choice (same as the WordPress site)</label>
          <label style={{ display: "block", margin: "6px 0 12px" }}><input type="checkbox" checked={!!v.testOnStaging} onChange={(e) => setV({ ...v, testOnStaging: e.target.checked })} /> Also load these tags before launch (staging). Leave off so test visits don't count in Google Analytics, Ads or Clarity.</label>
          <Field label="No ad pixels on these paths" hint="(one per line; patient-facing pages)"><textarea rows={3} value={v.adPixelExcludedPaths || ""} onChange={(e) => setV({ ...v, adPixelExcludedPaths: e.target.value })} /></Field>
        </div>
        <div className="a-card">
          <h3>Site verification</h3>
          {f("googleVerification", "Google Search Console", "content value only")}
          {f("facebookVerification", "Facebook domain verification", "content value only")}
          {f("ahrefsVerification", "Ahrefs site verification", "content value only")}
          {f("bingVerification", "Bing Webmaster Tools (msvalidate.01)", "content value only")}
          <h3 style={{ marginTop: 16 }}>Other code</h3>
          <Field label="Extra code in <head>" hint="(vendor tags; scripts run)"><textarea className="a-code" rows={4} value={v.headHtml || ""} onChange={(e) => setV({ ...v, headHtml: e.target.value })} /></Field>
          <Field label="Extra code before </body>" hint="(e.g. the Vapi voice widget)"><textarea className="a-code" rows={4} value={v.bodyHtml || ""} onChange={(e) => setV({ ...v, bodyHtml: e.target.value })} /></Field>
        </div>
      </div>
      <button className="a-btn primary" disabled={busy} onClick={save}>Save tracking settings</button>
    </>
  );
}

const GUIDE_ICONS = [["money", "Money"], ["phone", "Phone"], ["heart", "Care"], ["chip", "Technology"], ["users", "People"], ["tag", "Price tag"], ["chat", "Chat"]];

function GuideSettings() {
  const { v, setV, msg, save, busy } = useSetting("guide");
  const [openG, setOpenG] = useState(0);
  if (!v) return <p>Loading…</p>;
  const groups = v.groups || [];
  const setGroups = (g) => setV({ ...v, groups: g });
  const setG = (i, k, val) => setGroups(groups.map((g, j) => (j === i ? { ...g, [k]: val } : g)));
  const setItem = (i, k2, k, val) => setG(i, "items", groups[i].items.map((it, j) => (j === k2 ? { ...it, [k]: val } : it)));
  const moveIn = (arr, i, d) => { const n = [...arr]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n; };
  return (
    <div className="a-card" style={{ maxWidth: 900 }}>
      <Msg msg={msg} />
      <p className="a-muted">Opens by itself for first-time visitors (a centred window on computers, a sheet from the bottom on phones). Step 1 asks what they need help with; step 2 lists the services in that area. Visitors who skip or pick a service don't see it again for 30 days. Choices are sent to Google Analytics as <code>welcome_guide_choice</code>.</p>
      <label style={{ display: "block", margin: "6px 0 12px" }}><input type="checkbox" checked={v.enabled !== false} onChange={(e) => setV({ ...v, enabled: e.target.checked })} /> Show the welcome guide</label>
      <div className="a-grid a-g2">
        <Field label="Welcome title"><input value={v.greeting || ""} onChange={(e) => setV({ ...v, greeting: e.target.value })} /></Field>
        <Field label="Question"><input value={v.subtitle || ""} onChange={(e) => setV({ ...v, subtitle: e.target.value })} /></Field>
      </div>
      <h3 style={{ margin: "16px 0 4px", fontSize: "1rem" }}>Topics and services</h3>
      <p className="a-muted" style={{ fontSize: ".85rem", marginTop: 0 }}>A topic either opens its list of services, or (with a link and no services) goes straight to a page, like Pricing. Links: a page on this site (/pricing/), https://…, or <code>#talk-to-daisy</code> to open Daisy.</p>
      {groups.map((g, i) => (
        <div key={i} style={{ border: "1px solid #E2E8F0", borderRadius: 10, padding: 12, marginBottom: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "120px 1fr 1fr auto", gap: 8, alignItems: "center" }}>
            <select className="a-in" value={g.icon || "chat"} onChange={(e) => setG(i, "icon", e.target.value)}>{GUIDE_ICONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input className="a-in" value={g.label} placeholder="Topic" onChange={(e) => setG(i, "label", e.target.value)} />
            <input className="a-in" value={g.blurb || ""} placeholder="Short line under it" onChange={(e) => setG(i, "blurb", e.target.value)} />
            <span style={{ whiteSpace: "nowrap" }}>
              <button className="a-btn sm" disabled={i === 0} onClick={() => setGroups(moveIn(groups, i, -1))}>↑</button>{" "}
              <button className="a-btn sm" disabled={i === groups.length - 1} onClick={() => setGroups(moveIn(groups, i, 1))}>↓</button>{" "}
              <button className="a-btn sm" onClick={() => setOpenG(openG === i ? -1 : i)}>{openG === i ? "Hide services" : `Services (${(g.items || []).length})`}</button>{" "}
              <button className="a-btn sm" onClick={() => setGroups(groups.filter((_, j) => j !== i))}>Remove</button>
            </span>
          </div>
          {openG === i ? (
            <div style={{ marginTop: 10 }}>
              <Field label="Go straight to this link" hint="(only when the topic has no services)"><input value={g.url || ""} placeholder="/pricing/" onChange={(e) => setG(i, "url", e.target.value)} /></Field>
              {(g.items || []).map((it, k) => (
                <div key={k} style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr auto", gap: 6, marginBottom: 6 }}>
                  <input className="a-in" value={it.label} placeholder="Service" onChange={(e) => setItem(i, k, "label", e.target.value)} />
                  <input className="a-in" value={it.blurb || ""} placeholder="One line" onChange={(e) => setItem(i, k, "blurb", e.target.value)} />
                  <input className="a-in" value={it.url} placeholder="/page-address/" onChange={(e) => setItem(i, k, "url", e.target.value)} />
                  <span style={{ whiteSpace: "nowrap" }}>
                    <button className="a-btn sm" disabled={k === 0} onClick={() => setG(i, "items", moveIn(g.items, k, -1))}>↑</button>{" "}
                    <button className="a-btn sm" onClick={() => setG(i, "items", g.items.filter((_, j) => j !== k))}>✕</button>
                  </span>
                </div>
              ))}
              <button className="a-btn sm" onClick={() => setG(i, "items", [...(g.items || []), { label: "", blurb: "", url: "/" }])}>+ Add a service</button>
            </div>
          ) : null}
        </div>
      ))}
      {groups.length < 8 ? <button className="a-btn sm" onClick={() => { setGroups([...groups, { icon: "chat", label: "", blurb: "", url: "", items: [] }]); setOpenG(groups.length); }}>+ Add a topic</button> : null}
      <div className="a-grid a-g2" style={{ marginTop: 12 }}>
        <Field label="Trust line (bottom)"><input value={v.trustLine || ""} onChange={(e) => setV({ ...v, trustLine: e.target.value })} /></Field>
        <Field label="Skip link text"><input value={v.skipLabel || ""} onChange={(e) => setV({ ...v, skipLabel: e.target.value })} /></Field>
        <Field label="Open after (seconds)"><input type="number" min="0" max="60" value={v.delaySeconds ?? 3} onChange={(e) => setV({ ...v, delaySeconds: e.target.value })} /></Field>
        <Field label="Don't show on these pages" hint="(addresses separated by spaces)"><input value={v.hideOn || ""} onChange={(e) => setV({ ...v, hideOn: e.target.value })} /></Field>
      </div>
      <button className="a-btn primary" disabled={busy} onClick={save}>Save</button>
    </div>
  );
}

function DaisySettings() {
  const { v, setV, msg, save, busy } = useSetting("daisy");
  if (!v) return <p>Loading…</p>;
  return (
    <div className="a-card" style={{ maxWidth: 720 }}>
      <Msg msg={msg} />
      <p className="a-muted">The "Talk to Daisy" button at the bottom right of every page. Visitors give their name and phone number, then talk with Daisy by voice. Each one appears under <a href="/admin/leads">Leads</a> and is sent to monday.com.</p>
      <label style={{ display: "block", margin: "6px 0 12px" }}><input type="checkbox" checked={v.enabled !== false} onChange={(e) => setV({ ...v, enabled: e.target.checked })} /> Show the Daisy widget on the website</label>
      <Field label="Vapi public key"><input value={v.publicKey || ""} onChange={(e) => setV({ ...v, publicKey: e.target.value })} /></Field>
      <Field label="Daisy assistant ID"><input value={v.assistantId || ""} onChange={(e) => setV({ ...v, assistantId: e.target.value })} /></Field>
      <Field label="Support phone" hint="(shown if a call cannot connect)"><input value={v.supportPhone || ""} onChange={(e) => setV({ ...v, supportPhone: e.target.value })} /></Field>
      <p className="a-muted" style={{ fontSize: ".85rem" }}>Tip: any button or link to <code>#talk-to-daisy</code> in a page opens Daisy.</p>
      <button className="a-btn primary" disabled={busy} onClick={save}>Save</button>
    </div>
  );
}

function SeoSettings() {
  const { v, setV, env, msg, save, busy } = useSetting("seo");
  if (!v) return <p>Loading…</p>;
  return (
    <div className="a-card" style={{ maxWidth: 720 }}>
      <Msg msg={msg} />
      <div className={`a-msg ${env.indexable ? "ok" : "warn"}`}>
        {env.indexable ? "SITE_INDEXABLE is true: search engines may index this site." : "Search engines are blocked (robots.txt disallows all, pages carry noindex) because SITE_INDEXABLE is not set to true in Vercel. Set it only on the production deployment, on launch day."}
        <br />Site address used for canonical links: <b>{env.siteUrl || "(SITE_URL not set)"}</b>
      </div>
      <Field label="Site name"><input value={v.siteName} onChange={(e) => setV({ ...v, siteName: e.target.value })} /></Field>
      <Field label="Default social share image"><input value={v.defaultOgImage} onChange={(e) => setV({ ...v, defaultOgImage: e.target.value })} /></Field>
      <label><input type="checkbox" checked={!!v.noindex} onChange={(e) => setV({ ...v, noindex: e.target.checked })} /> Emergency switch: hide the whole site from search engines even in production</label>
      <div style={{ marginTop: 12 }}><button className="a-btn primary" disabled={busy} onClick={save}>Save</button></div>
      <p className="a-muted" style={{ fontSize: ".85rem" }}>Uploads: {env.blob ? "Vercel Blob connected." : "Vercel Blob not connected; image uploads are off."}</p>
    </div>
  );
}

function MondaySettings() {
  const [v, setV] = useState(null);
  const [token, setToken] = useState("");
  const [boardId, setBoardId] = useState("");
  const [statusLabel, setStatusLabel] = useState("New");
  const [groupId, setGroupId] = useState("");
  const [map, setMap] = useState(null);
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState("");
  const load = () => api("settings/monday").then((d) => { setV(d.value); setBoardId(d.value.boardId || ""); setGroupId(d.value.groupId || ""); setStatusLabel(d.value.statusLabel || "New"); }).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);
  async function run(action) {
    setBusy(action); say(); if (action === "check") setMap(null);
    try {
      const out = await api("monday", { method: "POST", data: { action, token, boardId, groupId } });
      if (action === "check") { setMap(out); if (!groupId && out.group) setGroupId(out.group.id); say("ok", `Connected to the board “${out.board.name}”.`); }
      else say("ok", `Test lead created in monday.com${out.group ? ` in “${out.group}”` : ""} with ${out.columns} columns filled. Open the board to check it, then delete it.`);
    } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function save(disconnect) {
    setBusy("save");
    try { await api("settings/monday", { method: "PUT", data: disconnect ? { disconnect: true, boardId, groupId, statusLabel } : { token, boardId, groupId, statusLabel } }); setToken(""); say("ok", disconnect ? "Disconnected. Demo requests are still saved in the dashboard." : "Saved. New demo requests now go to monday.com."); load(); } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  if (!v) return <><Msg msg={msg} /><p>Loading…</p></>;
  return (
    <div className="a-grid a-g2">
      <div className="a-card">
        <h2>Send demo requests to monday.com</h2>
        <Msg msg={msg} />
        <p>Status: <b>{v.connected ? `Connected (token from ${v.tokenSource})` : "Not connected"}</b></p>
        <Field label="monday.com API token" hint="(stored encrypted)"><input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder={v.connected ? "Paste a new token to replace the current one" : "eyJhbGciOi…"} /></Field>
        <Field label="Board ID" hint="(the number in the board's web address)"><input value={boardId} onChange={(e) => setBoardId(e.target.value)} placeholder="1234567890" /></Field>
        <Field label="Status label for new leads" hint="(used if the board has a Status column)"><input value={statusLabel} onChange={(e) => setStatusLabel(e.target.value)} /></Field>
        <div className="a-row">
          <button className="a-btn" disabled={!!busy} onClick={() => run("check")}>{busy === "check" ? "Checking…" : "1. Check board"}</button>
          <button className="a-btn" disabled={!!busy} onClick={() => run("test")}>{busy === "test" ? "Sending…" : "2. Send a test lead"}</button>
          <button className="a-btn primary" disabled={!!busy} onClick={() => save(false)}>3. Save</button>
          {v.tokenSource === "dashboard" ? <button className="a-btn danger" disabled={!!busy} onClick={() => save(true)}>Disconnect</button> : null}
          {v.connected ? <button className="a-btn" disabled={!!busy} onClick={async () => { setBusy("move"); try { const o = await api("monday", { method: "POST", data: { action: "move-all" } }); say("ok", `Moved ${o.moved.length} website leads into “${o.group}”.`); } catch (e) { say("err", e.message); } finally { setBusy(""); } }}>Move all website leads into the group</button> : null}
        </div>
        {map?.groups?.length ? (
          <Field label="Put new leads in this group"><select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">Automatic ({map.group ? map.group.title : "board's top group"})</option>
            {map.groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select></Field>
        ) : null}
        {map ? (
          <div style={{ marginTop: 14 }}>
            <h3>How each form field lands on “{map.board.name}”</h3>
            <table className="a-table"><thead><tr><th>Form field</th><th>monday.com column</th></tr></thead><tbody>
              {map.matched.map((m) => <tr key={m.field}><td>{m.field}</td><td><b>{m.column}</b> <span className="a-muted">({m.type})</span></td></tr>)}
            </tbody></table>
            {map.unmatched.length ? <p className="a-muted" style={{ fontSize: ".85rem" }}>Not on this board yet: {map.unmatched.join(", ")}. Add a column with that name to capture it.</p> : null}
          </div>
        ) : null}
      </div>
      <div className="a-card">
        <h3>Set up in 3 minutes</h3>
        <ol style={{ paddingLeft: 18 }}>
          <li><b>Token:</b> in monday.com click your profile picture → <b>Developers</b> → <b>My access tokens</b> → <b>Show</b> → copy.</li>
          <li><b>Board ID:</b> open the leads board; it is the number after <code>/boards/</code> in the address.</li>
          <li><b>Columns:</b> name them so they match: <i>Email</i> (Email type), <i>Phone</i> (Phone), <i>Practice</i>, <i>Service</i>, <i>Specialty</i>, <i>Monthly collections</i>, <i>Providers</i>, <i>Current billing</i>, <i>Billing plan</i>, <i>Role</i>, <i>Preferred time</i> (Date), <i>Challenges</i>, <i>Notes</i> (Long text), <i>Source page</i>, <i>Date received</i> (Date), <i>Status</i> (Status). Missing ones are skipped.</li>
          <li>Click <b>Check board</b>, then <b>Send a test lead</b>, then <b>Save</b>.</li>
        </ol>
        <p className="a-muted" style={{ fontSize: ".85rem" }}>Every request is also kept in Demo requests here, so nothing is lost if monday.com is down. The form asks visitors not to enter patient information.</p>
      </div>
    </div>
  );
}

function BrandingSettings() {
  const { v, setV, msg, save, busy } = useSetting("branding");
  const [up, setUp] = useState("");
  const [lib, setLib] = useState(false);
  const [dim, setDim] = useState(null);
  if (!v) return <p>Loading…</p>;
  const shown = v.favicon || "/favicon-default.svg";
  async function pick(e) {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try { setUp("Uploading…"); const r = await uploadFile(file, (p) => setUp(`Uploading… ${p}%`)); setV({ ...v, favicon: r.url }); setUp("Uploaded. Press Save to use it."); }
    catch (err) { setUp(err.message); }
  }
  const box = { border: "1px solid #E2E8F0", borderRadius: 14, background: "#fff", padding: 14 };
  const cap = { margin: "0 0 10px", fontSize: 12.5, fontWeight: 600, color: "#64748B" };
  return (
    <div className="a-card">
      <h2>Site icon (favicon)</h2>
      <p className="a-muted">The small image shown in browser tabs, Google results, bookmarks and phone home screens. Use a square PNG or SVG, at least 512 × 512 pixels, with a simple shape that is still clear when tiny.</p>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1.3fr) minmax(0,.7fr)", gap: 14, margin: "16px 0" }}>
        <div style={box}>
          <p style={cap}>Browser tab</p>
          <div style={{ background: "#DEE1E6", borderRadius: 10, padding: "8px 8px 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: "78%", background: "#fff", borderRadius: "8px 8px 0 0", padding: "8px 10px", fontSize: 12.5, color: "#1F2937" }}>
              <img src={shown} alt="" width={16} height={16} style={{ width: 16, height: 16, objectFit: "contain", flex: "none" }} />
              <span style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", flex: 1 }}>Medical Office Force | Billing, AI Receptionist</span>
              <span style={{ color: "#6B7280" }}>×</span>
            </div>
            <div style={{ background: "#fff", padding: "8px 10px 10px", borderTop: "1px solid #F1F5F9" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#F1F3F4", borderRadius: 999, padding: "6px 12px", fontSize: 12.5, color: "#3C4043" }}>🔒 <span>mof-eta.vercel.app</span></div>
            </div>
          </div>
        </div>
        <div style={box}>
          <p style={cap}>Google search result</p>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: "50%", background: "#F1F3F4", flex: "none" }}><img src={shown} alt="" width={18} height={18} style={{ width: 18, height: 18, objectFit: "contain" }} /></span>
            <div style={{ lineHeight: 1.3 }}><div style={{ fontSize: 13.5, color: "#202124" }}>Medical Office Force</div><div style={{ fontSize: 12, color: "#4D5156" }}>https://www.medicalofficeforce.com</div></div>
          </div>
          <div style={{ marginTop: 8, fontSize: 17, color: "#1A0DAB", lineHeight: 1.3 }}>Medical Billing, AI Receptionist & Practice Services</div>
          <div style={{ marginTop: 4, fontSize: 12.5, color: "#4D5156", lineHeight: 1.45 }}>Less paperwork. More time for your patients. Billing, an AI receptionist, websites and virtual staff for independent practices.</div>
        </div>
        <div style={{ ...box, background: "linear-gradient(160deg,#1E3A8A,#0EA5E9)", textAlign: "center", color: "#fff" }}>
          <p style={{ ...cap, color: "#E0F2FE" }}>Phone home screen</p>
          <img src={shown} alt="" width={60} height={60} style={{ width: 60, height: 60, objectFit: "contain", background: "#fff", borderRadius: 14, padding: 6, boxShadow: "0 6px 16px rgba(0,0,0,.25)" }} />
          <div style={{ marginTop: 6, fontSize: 12 }}>MOF</div>
        </div>
      </div>
      <p className="a-muted" style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13 }}>Actual sizes:
        {[16, 32, 48].map((n) => <img key={n} src={shown} alt={n === 48 ? "Current site icon" : ""} width={n} height={n} onLoad={n === 48 ? (e) => setDim([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight]) : undefined} style={{ width: n, height: n, objectFit: "contain" }} />)}
      </p>
      {v.favicon && dim && dim[0] && (Math.abs(dim[0] / dim[1] - 1) > 0.15 || Math.max(dim[0], dim[1]) < 180) ? (
        <p style={{ background: "#FFF7ED", border: "1px solid #FDBA74", color: "#9A3412", borderRadius: 10, padding: "10px 12px", fontSize: 13.5 }}>
          This image is {dim[0]} × {dim[1]} pixels. {Math.abs(dim[0] / dim[1] - 1) > 0.15 ? "It isn't square, so it will be squeezed small in the tab. " : ""}{Math.max(dim[0], dim[1]) < 180 ? "It is small and may look blurry. " : ""}A square image of just the logo mark (at least 512 × 512) works best.
        </p>
      ) : null}

      <p style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: "14px 0 10px" }}>
        <button className="a-btn sm" onClick={() => setLib(true)}>Choose from library</button>
        <label className="a-btn sm" style={{ cursor: "pointer" }}>Upload an image<input type="file" accept="image/png,image/svg+xml,image/webp,image/jpeg" onChange={pick} style={{ display: "none" }} /></label>
        <span className="a-muted">{up}</span>
      </p>
      <Field label="Or paste an image address" hint="(starting with https:// or /)"><input value={v.favicon || ""} placeholder="Empty = the built-in icon" onChange={(e) => setV({ ...v, favicon: e.target.value })} /></Field>
      <p style={{ display: "flex", gap: 8 }}><button className="a-btn" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>{v.favicon ? <button className="a-btn sm" onClick={() => setV({ ...v, favicon: "" })}>Use the built-in icon</button> : null}</p>
      <Msg msg={msg} />
      <p className="a-muted" style={{ marginTop: 10 }}>After saving, browsers can keep showing the old icon for a while. Open the site in a private window to see the new one straight away.</p>
      {lib ? <IconLibrary onPick={(url) => { setV({ ...v, favicon: url }); setUp("Chosen from the library. Press Save to use it."); setLib(false); }} onClose={() => setLib(false)} /> : null}
    </div>
  );
}

/** Picks an image from Files & media. */
function IconLibrary({ onPick, onClose }) {
  const [q, setQ] = useState("");
  const [files, setFiles] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    const t = setTimeout(() => { api(`media?kind=image&q=${encodeURIComponent(q)}`).then((d) => setFiles((d.files || []).filter((f) => /\.(png|svg|ico|webp|jpe?g|gif)(\?.*)?$/i.test(f.url)))).catch((e) => setErr(e.message)); }, 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="a-modal" role="dialog" aria-modal="true" aria-label="Choose a site icon from the library" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="a-card" style={{ maxWidth: 760 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><h2 style={{ margin: 0 }}>Choose from library</h2><button className="a-btn sm" onClick={onClose}>Close</button></div>
        <input className="a-in" autoFocus value={q} placeholder="Search images by name" onChange={(e) => setQ(e.target.value)} style={{ margin: "12px 0", width: "100%" }} />
        {err ? <p className="a-muted">{err}</p> : !files ? <p>Loading…</p> : !files.length ? <p className="a-muted">No images found. Upload one in Files & media, or use “Upload an image”.</p> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(110px,1fr))", gap: 10 }}>
            {files.slice(0, 120).map((f) => (
              <button key={f.id} onClick={() => onPick(f.url)} title={f.title || f.filename} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: 8, border: "1px solid #E2E8F0", borderRadius: 10, background: "#fff", cursor: "pointer" }}>
                <span style={{ display: "grid", placeItems: "center", width: "100%", aspectRatio: "1", background: "repeating-conic-gradient(#F1F5F9 0 25%, #fff 0 50%) 0 0/16px 16px", borderRadius: 8 }}><img src={f.url} alt="" loading="lazy" style={{ maxWidth: "80%", maxHeight: "80%", objectFit: "contain" }} /></span>
                <span style={{ fontSize: 12, color: "#334155", width: "100%", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{f.title || f.filename}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


/** Downloads the whole database as one .sql file that loads into an empty PostgreSQL database (moving hosts). */
function DatabaseCopy() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(null);

  async function run() {
    setBusy(true); setDone(null);
    try {
      setNote("Reading the list of tables…");
      const parts = [];
      let tag = "mofcopy";
      const chunks = [];
      const counts = [];
      const PAGE = 600000, CHUNK = 1500000;
      // Each request: 150-second limit, reply checked, up to 5 tries (Vercel replies can stall or arrive empty).
      const get = async (q, key) => {
        let last;
        for (let i = 0; i < 5; i++) {
          const ctl = new AbortController();
          const timer = setTimeout(() => ctl.abort(), 150000);
          try {
            const res = await fetch(`/api/admin/db-export?${q}`, { headers: { "x-mof-admin": "1" }, signal: ctl.signal, cache: "no-store" });
            if (res.status === 401 || res.status === 403) throw Object.assign(new Error("Please sign in again as a Medical Office Force admin."), { fatal: true });
            const out = await res.json();
            if (!res.ok) throw new Error(out.error || `Request failed (${res.status}).`);
            if (out[key] === undefined) throw new Error("Incomplete reply.");
            return out;
          } catch (e) {
            if (e.fatal) throw e;
            last = e;
            await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
          } finally { clearTimeout(timer); }
        }
        throw new Error(`The server did not answer after 5 tries (${last?.name === "AbortError" ? "timed out" : last?.message}). Press the button again.`);
      };
      const meta = await get("meta=1", "tables");
      for (const t of meta.tables) {
        let offset = 0;
        while (offset < t.count) {
          setNote(`Copying ${t.name}: ${offset} of ${t.count} rows…`);
          const { sizes } = await get(`table=${t.name}&offset=${offset}&limit=100&sizes=1`, "sizes");
          if (!sizes.length) break;
          if (sizes[0] > PAGE) {
            // One very large row: fetch it in pieces and join them.
            let text = "";
            for (let i = 0; i * CHUNK < sizes[0]; i++) {
              setNote(`Copying ${t.name}: row ${offset + 1} of ${t.count} (large, part ${i + 1} of ${Math.ceil(sizes[0] / CHUNK)})…`);
              text += (await get(`table=${t.name}&offset=${offset}&chunk=${i}`, "text")).text;
            }
            chunks.push({ table: t.name, text: `[${text}]` });
            offset += 1;
            continue;
          }
          let n = 0, sum = 0;
          while (n < sizes.length && sum + sizes[n] <= PAGE) sum += sizes[n++];
          const { rows } = await get(`table=${t.name}&offset=${offset}&limit=${n}`, "rows");
          if (!rows.length) break;
          chunks.push({ table: t.name, text: JSON.stringify(rows) });
          offset += rows.length;
        }
        counts.push([t.name, offset]);
      }
      while (chunks.some((c) => c.text.includes(`$${tag}$`)) || meta.schema.includes(`$${tag}$`)) tag += "x";
      const day = new Date().toISOString().slice(0, 10);
      const names = meta.tables.map((t) => `"${t.name}"`).join(", ");
      parts.push(
        `-- Medical Office Force CMS: full database copy\n-- Made ${meta.madeAt} from PostgreSQL ${meta.version}.\n` +
        `-- Contains logins (password hashes), leads and job applications: keep it private, delete it once loaded.\n` +
        `-- Load into an EMPTY PostgreSQL 16 or 17 database (e.g. the new Amazon RDS):\n` +
        `--   psql "<DATABASE_URL>" -v ON_ERROR_STOP=1 -f mof-database-${day}.sql\n` +
        `-- Row counts: ${counts.map(([n, c]) => `${n} ${c}`).join(", ")}\n\n` +
        `SET client_min_messages = warning;\nBEGIN;\n\n-- Tables (db/schema.sql)\n${meta.schema}\n\n` +
        `-- Data\nTRUNCATE ${names} RESTART IDENTITY CASCADE;\n`
      );
      for (const c of chunks) parts.push(`INSERT INTO "${c.table}" SELECT * FROM json_populate_recordset(NULL::"${c.table}", $${tag}$${c.text}$${tag}$);\n`);
      parts.push("\n-- Next new row numbers continue after the copied ones\n");
      const seqs = meta.tables.flatMap((t) => t.serial.map((col) => `setval(pg_get_serial_sequence('"${t.name}"', '${col}'), COALESCE((SELECT max("${col}") FROM "${t.name}"), 0) + 1, false)`));
      if (seqs.length) parts.push(`SELECT count(*) AS counters_reset FROM (VALUES ${seqs.map((q) => `(${q})`).join(", ")}) v;\n`);
      parts.push("\nCOMMIT;\n");
      const blob = new Blob(parts, { type: "application/sql" });
      const name = `mof-database-${day}.sql`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      setDone({ name, size: blob.size, counts });
      setNote("");
    } catch (e) { setNote(e.message); }
    setBusy(false);
  }

  return (
    <div className="a-card">
      <h2>Database copy</h2>
      <p className="a-muted">Downloads everything in this dashboard (all websites, pages, posts, settings, logins, leads and job applications) as one file. Use it to move the CMS to a new server, for example Amazon RDS. Uploaded images and files are not inside; they are copied separately.</p>
      <p style={{ background: "#FFF7ED", border: "1px solid #FDBA74", color: "#9A3412", borderRadius: 10, padding: "10px 12px", fontSize: 13.5 }}>The file holds people's contact details and login data. Send it only through a secure channel (not email or chat), and delete it once it is loaded. Saved connector settings inside it only work with the same SESSION_SECRET.</p>
      <p><button className="a-btn" disabled={busy} onClick={run}>{busy ? "Preparing…" : "Download database copy"}</button> <span className="a-muted">{note}</span></p>
      {done ? (
        <div className="a-muted" style={{ fontSize: 13.5 }}>
          <p><b>{done.name}</b> downloaded ({(done.size / 1048576).toFixed(1)} MB): {done.counts.map(([n, c]) => `${n} ${c}`).join(" · ")}.</p>
          <p>Load it into an empty database: <code>psql "&lt;DATABASE_URL&gt;" -v ON_ERROR_STOP=1 -f {done.name}</code></p>
        </div>
      ) : null}
    </div>
  );
}


/** Healthcare rule: clinician sign-off for AI-written content (per website). */
function ComplianceSettings() {
  const { v, setV, msg, save, busy } = useSetting("compliance");
  if (!v) return <p>Loading…</p>;
  return (
    <div className="a-card">
      <h2>Compliance</h2>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontWeight: 400, margin: "6px 0 10px" }}>
        <input type="checkbox" style={{ marginTop: 4 }} checked={v.medicalReview !== false} onChange={(e) => setV({ ...v, medicalReview: e.target.checked })} />
        <span><b>Clinician sign-off for AI-written content</b> (recommended)<br /><span className="a-muted">Pages and blog posts that Claude wrote or changed can only go live after a clinician reviewer signs off that exact version. Any later change needs a new sign-off. A live page keeps showing its previous version until then. Content written by hand is not affected.</span></span>
      </label>
      <p className="a-muted" style={{ fontSize: 13 }}>Choose reviewers under <a href="/admin/users">Users</a> → Clinician reviewer. Every sign-off is recorded in the <a href="/admin/audit">Audit log</a> with the reviewer's name, credentials and note. This applies to the website selected at the top of the menu.</p>
      <button className="a-btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
      <Msg msg={msg} />
    </div>
  );
}

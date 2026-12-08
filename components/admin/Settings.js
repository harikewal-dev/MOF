"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg, Tabs } from "./ui";

export default function Settings() {
  const [tab, setTab] = useState("ai");
  return (
    <>
      <div className="a-head"><div><h1>Settings</h1><p>Claude AI, tracking codes and search engine settings. Admins only.</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={[["ai", "Claude AI"], ["tracking", "Tracking & verification"], ["seo", "Search engines"]]} />
      {tab === "ai" ? <AiSettings /> : tab === "tracking" ? <TrackingSettings /> : <SeoSettings />}
    </>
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
        <p>Status: <b>{v.connected ? `Connected (key from ${v.keySource})` : "Not connected"}</b></p>
        <Field label="Anthropic API key" hint="(stored encrypted; never shown again)"><input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={v.connected ? "Enter a new key to replace the current one" : "sk-ant-…"} /></Field>
        <Field label="Model" hint={`(leave empty for ${v.defaultModel})`}><input value={model} onChange={(e) => setModel(e.target.value)} placeholder={v.defaultModel} /></Field>
        <div className="a-row">
          <button className="a-btn ai" disabled={busy || (!key && !v.connected)} onClick={() => test(!!key)}>Test connection</button>
          <button className="a-btn primary" disabled={busy || (!key && !model && !v.connected)} onClick={() => save(false)}>Save</button>
          {v.keySource === "dashboard" ? <button className="a-btn danger" disabled={busy} onClick={() => save(true)}>Disconnect</button> : null}
        </div>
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
          <Field label="No ad pixels on these paths" hint="(one per line; patient-facing pages)"><textarea rows={3} value={v.adPixelExcludedPaths || ""} onChange={(e) => setV({ ...v, adPixelExcludedPaths: e.target.value })} /></Field>
        </div>
        <div className="a-card">
          <h3>Site verification</h3>
          {f("googleVerification", "Google Search Console", "content value only")}
          {f("facebookVerification", "Facebook domain verification", "content value only")}
          {f("ahrefsVerification", "Ahrefs site verification", "content value only")}
          <h3 style={{ marginTop: 16 }}>Other code</h3>
          <Field label="Extra code in <head>" hint="(vendor tags; scripts run)"><textarea className="a-code" rows={4} value={v.headHtml || ""} onChange={(e) => setV({ ...v, headHtml: e.target.value })} /></Field>
          <Field label="Extra code before </body>" hint="(e.g. the Vapi voice widget)"><textarea className="a-code" rows={4} value={v.bodyHtml || ""} onChange={(e) => setV({ ...v, bodyHtml: e.target.value })} /></Field>
        </div>
      </div>
      <button className="a-btn primary" disabled={busy} onClick={save}>Save tracking settings</button>
    </>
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

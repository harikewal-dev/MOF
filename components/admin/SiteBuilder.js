"use client";
import { useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg } from "./ui";

const EXAMPLE = {
  name: "Athens Heart Center",
  about: "Cardiology practice offering heart checkups, echocardiograms, stress tests, heart rhythm monitoring and care for high blood pressure and cholesterol. Led by board-certified cardiologists.",
  audience: "Adults in Athens, GA and nearby counties, and doctors who refer patients",
  services: "Consultations, echocardiogram, stress testing, Holter and event monitors, hypertension and cholesterol management, remote patient monitoring",
  location: "Athens, Georgia",
  style: "Calm, trustworthy and modern. Deep navy with a warm red accent, lots of white space, rounded cards.",
};

/**
 * Build a website from a written brief: describe the business → review the plan → Claude writes the design and every page.
 * Each step is a separate request, so a large site never hits a time limit, and progress is shown as it goes.
 */
export default function SiteBuilder() {
  const [b, setB] = useState({ name: "", about: "", audience: "", services: "", location: "", phone: "", email: "", address: "", hours: "", style: "", brand: "", pages: "", extra: "" });
  const [plan, setPlan] = useState(null);
  const [steps, setSteps] = useState([]);
  const [siteId, setSiteId] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, say] = useMsg();
  const f = (k, label, opts = {}) => (
    <Field label={label} hint={opts.hint}>
      {opts.rows ? <textarea rows={opts.rows} value={b[k]} placeholder={opts.ph || ""} onChange={(e) => setB({ ...b, [k]: e.target.value })} /> : <input value={b[k]} placeholder={opts.ph || ""} onChange={(e) => setB({ ...b, [k]: e.target.value })} />}
    </Field>
  );

  async function makePlan(e) {
    e?.preventDefault();
    setBusy("plan");
    say("info", "Claude is planning the pages, colors and fonts…");
    try { const d = await api("ai/site-build", { method: "POST", data: { step: "plan", brief: b } }); setPlan(d.plan); say("ok", "Here's the plan. Change anything you like, then build."); }
    catch (x) { say("err", x.message); } finally { setBusy(""); }
  }

  const mark = (key, state, note = "") => setSteps((s) => s.map((x) => (x.key === key ? { ...x, state, note } : x)));

  async function build() {
    const list = [
      { key: "create", label: "Create the site", state: "wait" },
      { key: "theme", label: "Design: colors, fonts, header and footer", state: "wait" },
      ...plan.pages.map((p) => ({ key: "page:" + p.slug, label: `Write the ${p.title} page`, state: "wait", slug: p.slug })),
      { key: "finish", label: "Add 404 and thank-you pages", state: "wait" },
    ];
    setSteps(list);
    setBusy("build");
    say("info", "Building. This takes a few minutes; keep this tab open.");
    let id = siteId;
    const run = async (key, fn) => {
      mark(key, "run");
      for (let attempt = 1; attempt <= 2; attempt++) {
        try { await fn(); mark(key, "done"); return true; }
        catch (x) { if (attempt === 2) { mark(key, "fail", x.message); return false; } mark(key, "run", "Retrying…"); }
      }
    };
    if (!id && !(await run("create", async () => { id = (await api("ai/site-build", { method: "POST", data: { step: "create", brief: b, plan } })).siteId; setSiteId(id); }))) return stop();
    if (id) mark("create", "done");
    if (!(await run("theme", () => api("ai/site-build", { method: "POST", data: { step: "theme", siteId: id } })))) return stop();
    let failed = 0;
    for (const p of plan.pages) if (!(await run("page:" + p.slug, () => api("ai/site-build", { method: "POST", data: { step: "page", siteId: id, slug: p.slug } })))) failed++;
    await run("finish", () => api("ai/site-build", { method: "POST", data: { step: "finish", siteId: id } }));
    await api("sites/select", { method: "POST", data: { id } }).catch(() => {});
    setBusy("done");
    say(failed ? "warn" : "ok", failed ? `Built, but ${failed} page${failed > 1 ? "s" : ""} failed. Use "Try again" next to them.` : "Your website is ready. Preview it, fill in the [Add: …] placeholders, then connect the domain.");
    function stop() { setBusy(""); say("err", "The build stopped. Fix the problem shown and press Build again; finished steps are kept."); }
  }

  async function retry(step) {
    mark(step.key, "run");
    try {
      await api("ai/site-build", { method: "POST", data: step.slug ? { step: "page", siteId, slug: step.slug } : { step: step.key, siteId } });
      mark(step.key, "done");
    } catch (x) { mark(step.key, "fail", x.message); }
  }

  const setPage = (i, k, v) => setPlan({ ...plan, pages: plan.pages.map((p, j) => (j === i ? { ...p, [k]: v } : p)) });

  return (
    <>
      <div className="a-head">
        <div><a href="/admin/sites">← Websites</a><h1>Build a website with AI</h1><p>Describe the business. Claude plans the site, designs it and writes every page. You review the plan first, and every page stays editable afterwards.</p></div>
      </div>
      <Msg msg={msg} />

      {!plan ? (
        <form className="a-card" style={{ maxWidth: 900 }} onSubmit={makePlan}>
          <div className="a-row" style={{ justifyContent: "space-between" }}><h3 style={{ margin: 0 }}>1. About the business</h3><button type="button" className="a-btn sm" onClick={() => setB({ ...b, ...EXAMPLE })}>Fill with an example</button></div>
          <div className="a-grid a-g2">
            {f("name", "Business name")}
            {f("location", "Location / area served")}
          </div>
          {f("about", "What they do", { rows: 3, hint: "(a few sentences: services, who leads it, what makes it different)" })}
          <div className="a-grid a-g2">
            {f("services", "Services", { rows: 3, hint: "(comma separated)" })}
            {f("audience", "Who it's for", { rows: 3 })}
          </div>
          <h3>2. Contact details <span className="a-muted" style={{ fontWeight: 400, fontSize: ".9rem" }}>(only what you give here appears on the site)</span></h3>
          <div className="a-grid a-g2">
            {f("phone", "Phone")}{f("email", "Email")}{f("address", "Address")}{f("hours", "Opening hours")}
          </div>
          <h3>3. Look and pages</h3>
          {f("style", "Style", { rows: 2, ph: "e.g. warm and friendly, soft greens, rounded shapes, lots of white space", hint: "(describe it in your own words)" })}
          <div className="a-grid a-g2">
            <Field label="Brand color" hint="(optional)"><div className="a-row"><input type="color" value={b.brand || "#0f766e"} onChange={(e) => setB({ ...b, brand: e.target.value })} style={{ width: 70, height: 40, padding: 2 }} />{b.brand ? <button type="button" className="a-btn sm" onClick={() => setB({ ...b, brand: "" })}>Let Claude choose</button> : <span className="a-muted">Claude chooses</span>}</div></Field>
            {f("pages", "Pages wanted", { ph: "e.g. Home, About, Services, Patient forms, Contact", hint: "(optional)" })}
          </div>
          {f("extra", "Anything else", { rows: 2, ph: "e.g. mention telehealth visits; add a FAQ; Spanish-speaking staff" })}
          <button className="a-btn ai" disabled={!!busy}>{busy === "plan" ? "Planning…" : "✦ Plan the website"}</button>
        </form>
      ) : (
        <div className="a-grid a-g2" style={{ alignItems: "start" }}>
          <div className="a-card">
            <h3>Plan for {b.name}</h3>
            <p className="a-muted">{plan.style}</p>
            <div className="a-row" style={{ margin: "8px 0 14px" }}>
              {Object.entries(plan.palette).map(([k, v]) => <span key={k} title={k} style={{ width: 32, height: 32, borderRadius: 8, background: v, border: "1px solid #CBD5E1", display: "inline-block" }} />)}
              <span className="a-muted">Fonts: {plan.fonts.heading} / {plan.fonts.body}</span>
            </div>
            <Field label="Tagline"><input value={plan.tagline} onChange={(e) => setPlan({ ...plan, tagline: e.target.value })} disabled={!!busy} /></Field>
            <h4>Pages</h4>
            {plan.pages.map((p, i) => (
              <div key={i} style={{ border: "1px solid #E2E8F0", borderRadius: 10, padding: 10, marginBottom: 8 }}>
                <div className="a-row">
                  <input className="a-in" value={p.title} onChange={(e) => setPage(i, "title", e.target.value)} disabled={!!busy} style={{ flex: 1 }} />
                  <code className="a-muted">{p.slug === "home" ? "/" : `/${p.slug}/`}</code>
                  {!["home", "contact"].includes(p.slug) && !busy ? <button className="a-btn sm" onClick={() => setPlan({ ...plan, pages: plan.pages.filter((_, j) => j !== i) })}>Remove</button> : null}
                </div>
                <textarea className="a-in" rows={2} style={{ marginTop: 6 }} value={p.purpose} onChange={(e) => setPage(i, "purpose", e.target.value)} disabled={!!busy} />
              </div>
            ))}
            {!busy ? (
              <div className="a-row" style={{ marginTop: 10 }}>
                <button className="a-btn ai" onClick={build}>✦ Build the website</button>
                <button className="a-btn" onClick={() => makePlan()}>Plan again</button>
                <button className="a-btn" onClick={() => setPlan(null)}>Edit the brief</button>
              </div>
            ) : null}
          </div>

          <div className="a-card">
            <h3>Progress</h3>
            {!steps.length ? <p className="a-muted">Press "Build the website" when the plan looks right. It takes about a minute per page.</p> : (
              <ol className="a-steps">
                {steps.map((s) => (
                  <li key={s.key} className={s.state}>
                    <span>{s.state === "done" ? "✓" : s.state === "run" ? "…" : s.state === "fail" ? "!" : "·"}</span>
                    <div>{s.label}{s.note ? <div className="a-muted" style={{ fontSize: ".8rem" }}>{s.note}</div> : null}</div>
                    {s.state === "fail" && siteId && busy !== "build" ? <button className="a-btn sm" onClick={() => retry(s)}>Try again</button> : null}
                  </li>
                ))}
              </ol>
            )}
            {busy === "done" && siteId ? (
              <div className="a-row" style={{ marginTop: 14 }}>
                <a className="a-btn primary" href={`/api/admin/sites/preview?id=${siteId}`} target="_blank" rel="noopener">Preview the website ↗</a>
                <a className="a-btn" href="/admin/pages">Edit pages</a>
                <a className="a-btn" href="/admin/design">Adjust the design</a>
                <a className="a-btn" href="/admin/sites">Connect the domain</a>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

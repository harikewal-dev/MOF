"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { PROBLEMS, CONTACT, matchProblems } from "@/lib/practice-problems";

/**
 * Practice assistant (the welcome guide). Opens by itself for first-time visitors and asks
 * "What's slowing your practice down?". The practitioner types the problem in their own words or picks one,
 * and the assistant shows how we fix it, what changes, and how to book a demo or call.
 *
 * Matching runs in the browser against lib/practice-problems.js: nothing typed here is sent anywhere,
 * not even to analytics (only the matched problem's id is). Visitors are asked not to type patient details.
 * Desktop: a centred window. Phones: a sheet from the bottom that never covers the whole page.
 * Skip, ✕, Escape or a click outside closes it; after a skip or a choice it stays away for 30 days.
 */
const KEY = "mofWelcomeGuide";
const DAYS = 30;

function seenRecently() {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || "null");
    return v && Date.now() - v.at < DAYS * 864e5;
  } catch {
    return false;
  }
}
function remember(state) {
  try { window.localStorage.setItem(KEY, JSON.stringify({ state, at: Date.now() })); } catch {}
}
function track(event, data) {
  try { (window.dataLayer = window.dataLayer || []).push({ event, ...data }); } catch {}
}
const Ic = ({ name, className = "" }) => <span className={`ic ic-${name} ${className}`} aria-hidden="true" />;
const DAISY = /#talk-to-daisy$/;
const EXAMPLES = ["Insurance keeps denying our claims", "Patients say they can't reach us", "We lost our biller last month"];

export default function WelcomeGuide({ config, logo }) {
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState(null); // { main, others, none }
  const box = useRef(null);
  const input = useRef(null);
  const hidden = String(config?.hideOn || "")
    .split(/\s+/)
    .filter(Boolean)
    .some((p) => path === p || path.startsWith(p.replace(/\/?$/, "/")));
  const daisy = useMemo(() => (config?.groups || []).flatMap((g) => g.items || []).some((i) => DAISY.test(i.url || "")), [config]);

  useEffect(() => {
    if (!config?.enabled || hidden || open || seenRecently()) return;
    const t = setTimeout(() => {
      // Wait while the visitor is in the mobile menu, Daisy or a form field.
      const active = document.activeElement;
      const busy = document.querySelector(".mof-daisy__panel:not([hidden])") || document.body.classList.contains("nav-open") || (active && /INPUT|SELECT|TEXTAREA/.test(active.tagName));
      // Pages with the problem check-up built in (the homepage) don't need the popup as well.
      if (seenRecently() || busy || document.querySelector("[data-finder]")) return;
      setOpen(true);
      track("welcome_guide_shown", {});
    }, Math.max(0, Number(config.delaySeconds ?? 3)) * 1000);
    return () => clearTimeout(t);
  }, [path, hidden, config, open]);

  useEffect(() => {
    if (!open) return;
    box.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === "Escape") close("skipped"); };
    const onClick = (e) => { if (e.target.closest?.(".mof-daisy__launcher")) close("daisy"); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("click", onClick); };
  }, [open]);

  useEffect(() => { box.current?.querySelector(".wg-body")?.scrollTo?.(0, 0); }, [result]);

  if (!open || hidden) return null;

  function close(state) {
    remember(state);
    if (state === "skipped") track("welcome_guide_skip", { guide_step: result ? "answer" : "start" });
    setOpen(false);
  }
  function choose(p, how) {
    const others = PROBLEMS.filter((x) => x.id !== p.id && x.service === p.service).slice(0, 2);
    setResult({ main: p, others });
    track("welcome_guide_choice", { guide_category: how, guide_choice: p.id });
  }
  function ask(e) {
    e.preventDefault();
    const found = matchProblems(text, 3);
    if (found.length) {
      setResult({ main: found[0], others: found.slice(1) });
      track("welcome_guide_choice", { guide_category: "typed", guide_choice: found[0].id });
    } else {
      setResult({ none: true });
      track("welcome_guide_choice", { guide_category: "typed", guide_choice: "no_match" });
    }
  }
  function leave(label) {
    remember("chosen");
    track("welcome_guide_cta", { guide_choice: result?.main?.id || "none", guide_cta: label });
  }

  const p = result?.main;
  return (
    <div className="wg-layer" onMouseDown={(e) => { if (e.target === e.currentTarget) close("skipped"); }}>
      <section ref={box} tabIndex={-1} className="wg wg2" role="dialog" aria-modal="false" aria-labelledby="wg-title" aria-describedby="wg-sub">
        <header className="wg-head">
          {result ? (
            <button type="button" className="wg-back" onClick={() => { setResult(null); setTimeout(() => input.current?.focus(), 0); }} aria-label="Ask about something else">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 5.3a1 1 0 0 1 0 1.4L9.4 12l5.3 5.3a1 1 0 1 1-1.4 1.4l-6-6a1 1 0 0 1 0-1.4l6-6a1 1 0 0 1 1.4 0Z" /></svg>
            </button>
          ) : (
            <span className="wg2-badge" aria-hidden="true"><Ic name="sparkles" /></span>
          )}
          <div className="wg-heading">
            <p className="wg2-kicker">{p ? "Your fix" : "AI practice assistant"}</p>
            <h2 id="wg-title" className="wg-title">{p ? "Here's how AI and our team fix it" : result?.none ? "Let's find the right fix together" : "What should AI take off your plate first?"}</h2>
            <p id="wg-sub" className="wg-sub">
              {p ? "Based on what you told us. See it live in a free 30-minute demo." : result?.none ? "Pick the closest problem below, or talk to a person." : "Tell us what's slowing your practice down, or pick one below. You'll see the fix in seconds."}
            </p>
          </div>
          <button type="button" className="wg-close" aria-label="Close" onClick={() => close("skipped")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.7 5.3a1 1 0 0 0-1.4 1.4L10.6 12l-5.3 5.3a1 1 0 1 0 1.4 1.4l5.3-5.3 5.3 5.3a1 1 0 0 0 1.4-1.4L13.4 12l5.3-5.3a1 1 0 0 0-1.4-1.4L12 10.6 6.7 5.3Z" /></svg>
          </button>
        </header>

        <div className="wg-body">
          {!result ? (
            <>
              <form className="wg2-ask" onSubmit={ask}>
                <label htmlFor="wg2-text" className="wg2-label">Describe it in your own words</label>
                <div className="wg2-field">
                  <input id="wg2-text" ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" placeholder={`For example: ${EXAMPLES[0]}`} />
                  <button type="submit" className="wg2-go" disabled={text.trim().length < 3}><Ic name="search" /><span>Find my fix</span></button>
                </div>
                <p className="wg2-note"><Ic name="lock" />Please don't include patient names or health details. What you type stays in your browser.</p>
              </form>
              <p className="wg2-or">Or pick what costs you most</p>
              <ul className="wg2-chips">
                {PROBLEMS.map((x) => (
                  <li key={x.id}><button type="button" className="wg2-chip" onClick={() => choose(x, "picked")}><span className="wg2-chip-tile"><Ic name={x.icon} /></span><span>{x.short}</span></button></li>
                ))}
              </ul>
            </>
          ) : p ? (
            <div className="wg2-rx">
              <div className="wg2-rx-head">
                <span className="ic-tile"><Ic name={p.icon} /></span>
                <div><small>The problem</small><h3>{p.label}</h3></div>
              </div>
              <p className="wg2-step">How we fix it</p>
              <ul className="wg2-fix">{p.fixes.map((f) => <li key={f}><Ic name="check" /><span>{f}</span></li>)}</ul>
              <p className="wg2-change"><Ic name="trending-up" /><span>{p.changes}</span></p>
              <div className="wg2-actions">
                <a className="wg2-btn wg2-primary" href={`/request-a-demo/?service=${p.service}&problem=${p.id}#book`} onClick={() => leave("demo")}><Ic name="calendar" /><span>Book my free AI demo</span></a>
                <a className="wg2-btn" href={CONTACT.phoneHref} onClick={() => leave("call")}><Ic name="phone" /><span>Call {CONTACT.phone}</span></a>
              </div>
              <a className="wg2-more" href={p.url} onClick={() => leave("learn_more")}>{p.linkText}</a>
              {result.others?.length ? (
                <div className="wg2-also">
                  <p>Also related</p>
                  <ul className="wg2-chips wg2-chips-sm">
                    {result.others.map((x) => <li key={x.id}><button type="button" className="wg2-chip" onClick={() => choose(x, "related")}><span className="wg2-chip-tile"><Ic name={x.icon} /></span><span>{x.short}</span></button></li>)}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <ul className="wg2-chips">
                {PROBLEMS.map((x) => (
                  <li key={x.id}><button type="button" className="wg2-chip" onClick={() => choose(x, "after_no_match")}><span className="wg2-chip-tile"><Ic name={x.icon} /></span><span>{x.short}</span></button></li>
                ))}
              </ul>
              <div className="wg2-actions wg2-actions-top">
                <a className="wg2-btn wg2-primary" href="/request-a-demo/?service=multiple#book" onClick={() => leave("demo")}><Ic name="calendar" /><span>Book a free demo</span></a>
                <a className="wg2-btn" href={CONTACT.phoneHref} onClick={() => leave("call")}><Ic name="phone" /><span>Call {CONTACT.phone}</span></a>
              </div>
            </>
          )}
        </div>

        <footer className="wg-foot">
          <div className="wg-cta">
            {daisy ? (
              <>
                <span>Prefer to talk it through?</span>
                <button type="button" className="wg-link wg2-daisy" data-daisy-open onClick={() => { remember("chosen"); track("welcome_guide_cta", { guide_cta: "daisy" }); setOpen(false); }}><Ic name="mic" /><span>Talk to Daisy, our AI voice assistant</span></button>
              </>
            ) : (
              <>
                <span>Want to try our AI receptionist?</span>
                <a className="wg-link" href={CONTACT.demoHref} onClick={() => leave("demo_line")}>Call {CONTACT.demoLine}</a>
              </>
            )}
          </div>
          <div className="wg-meta">
            <span className="wg-trust"><Ic name="shield-check" />{config.trustLine || "Physician-led · HIPAA-compliant · BAA with every practice"}</span>
            <button type="button" className="wg-skip" onClick={() => close("skipped")}>{config.skipLabel || "Skip"}</button>
          </div>
        </footer>
      </section>
    </div>
  );
}

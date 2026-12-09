"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Welcome guide. Opens by itself for first-time visitors:
 *  step 1 — "What can we help your practice with today?" (billing, front desk, care programs, technology, staffing, pricing)
 *  step 2 — the services in that area, each with one line, linking straight to its page.
 * Desktop: a centred welcome window. Phones: a sheet from the bottom that never covers the whole page
 * (Google ranks pages lower on mobile when a popup covers the content).
 * Skip, ✕, Escape or a click outside closes it; after a skip or a choice it stays away for 30 days.
 * "#talk-to-daisy" opens the Daisy voice widget instead of a page.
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

const ICONS = {
  money: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15.9V19h-2v-1.1c-1.6-.3-2.9-1.3-3-3h2c.1.9.8 1.4 2 1.4 1.3 0 1.8-.6 1.8-1.2 0-.7-.4-1.1-2.2-1.6-2-.5-3.3-1.2-3.3-2.9 0-1.4 1.1-2.4 2.7-2.7V6.8h2v1.1c1.6.3 2.5 1.5 2.6 2.8h-2c-.1-.8-.6-1.3-1.7-1.3-1 0-1.6.5-1.6 1.1 0 .6.5.9 2.2 1.4 1.9.5 3.3 1.2 3.3 3.1 0 1.5-1.1 2.5-2.8 2.9Z",
  phone: "M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1L6.6 10.8Z",
  heart: "M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2 0 3.4 1 4.3 2.4.9-1.4 2.3-2.4 4.3-2.4 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21Zm-1-12v3H8v2h3v3h2v-3h3v-2h-3V9h-2Z",
  chip: "M9 2h2v2h2V2h2v2h1a3 3 0 0 1 3 3v1h2v2h-2v2h2v2h-2v2h2v2h-2v1a3 3 0 0 1-3 3h-1v2h-2v-2h-2v2H9v-2H8a3 3 0 0 1-3-3v-1H3v-2h2v-2H3v-2h2V8H3V6h2V7a3 3 0 0 1 3-3h1V2Zm0 7v6h6V9H9Z",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7.5 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM9 13c-3.3 0-7 1.6-7 4.5V20h14v-2.5C16 14.6 12.3 13 9 13Zm7.5 0c-.5 0-1 0-1.5.1 1.2.9 2 2.3 2 4.4V20h5v-2.5c0-2.9-3.2-4.5-5.5-4.5Z",
  tag: "M3 3h8l10 10-8 8L3 11V3Zm4.5 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  chat: "M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2Z",
};
const Icon = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={ICONS[name] || ICONS.chat} /></svg>;
const Chevron = () => <svg className="wg-chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.3 5.3a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1 0 1.4l-6 6a1 1 0 1 1-1.4-1.4l5.3-5.3-5.3-5.3a1 1 0 0 1 0-1.4Z" /></svg>;
const Mic = () => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.91V20H8.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2H13v-2.59a6 6 0 0 0 5-5.91Z" /></svg>;
const DAISY = /#talk-to-daisy$/;

export default function WelcomeGuide({ config, logo }) {
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(null);
  const box = useRef(null);
  const groups = (config?.groups || []).filter((g) => g?.label && (g.url || g.items?.length));
  const hidden = String(config?.hideOn || "")
    .split(/\s+/)
    .filter(Boolean)
    .some((p) => path === p || path.startsWith(p.replace(/\/?$/, "/")));

  useEffect(() => {
    if (!config?.enabled || !groups.length || hidden || open || seenRecently()) return;
    const t = setTimeout(() => {
      // Wait while the visitor is in the mobile menu, Daisy or a form field.
      const busy = document.querySelector(".mof-daisy__panel:not([hidden])") || document.body.classList.contains("nav-open");
      if (seenRecently() || busy) return;
      setOpen(true);
      track("welcome_guide_shown", {});
    }, Math.max(0, Number(config.delaySeconds ?? 3)) * 1000);
    return () => clearTimeout(t);
  }, [path, hidden, config, open, groups.length]);

  useEffect(() => {
    if (!open) return;
    box.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === "Escape") close("skipped"); };
    const onClick = (e) => { if (e.target.closest?.(".mof-daisy__launcher")) close("daisy"); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("click", onClick); };
  }, [open]);

  useEffect(() => { box.current?.querySelector(".wg-body")?.scrollTo?.(0, 0); }, [group]);

  if (!open || hidden) return null;

  function close(state) {
    remember(state);
    if (state === "skipped") track("welcome_guide_skip", { guide_step: group ? group.label : "start" });
    setOpen(false);
  }
  // Links keep the guide on screen until the next page loads (closing it here could cancel the tap on phones).
  function pick(g, item, { closeNow = false } = {}) {
    remember("chosen");
    track("welcome_guide_choice", { guide_category: g.label, guide_choice: item ? item.label : g.label });
    if (closeNow) setOpen(false);
  }

  const daisyItem = groups.flatMap((g) => g.items || []).find((i) => DAISY.test(i.url || ""));

  return (
    <div className="wg-layer" onMouseDown={(e) => { if (e.target === e.currentTarget) close("skipped"); }}>
      <section ref={box} tabIndex={-1} className="wg" role="dialog" aria-modal="false" aria-labelledby="wg-title" aria-describedby="wg-sub">
        <header className="wg-head">
          {group ? (
            <button type="button" className="wg-back" onClick={() => setGroup(null)} aria-label="Back to all topics">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 5.3a1 1 0 0 1 0 1.4L9.4 12l5.3 5.3a1 1 0 1 1-1.4 1.4l-6-6a1 1 0 0 1 0-1.4l6-6a1 1 0 0 1 1.4 0Z" /></svg>
            </button>
          ) : logo ? (
            <img className="wg-logo" src={logo} alt="" width="40" height="40" />
          ) : (
            <span className="wg-mark" aria-hidden="true">MOF</span>
          )}
          <div className="wg-heading">
            <h2 id="wg-title" className="wg-title">{group ? group.label : config.greeting}</h2>
            <p id="wg-sub" className="wg-sub">{group ? "Choose a service to see how it works." : config.subtitle}</p>
          </div>
          <button type="button" className="wg-close" aria-label="Close" onClick={() => close("skipped")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.7 5.3a1 1 0 0 0-1.4 1.4L10.6 12l-5.3 5.3a1 1 0 1 0 1.4 1.4l5.3-5.3 5.3 5.3a1 1 0 0 0 1.4-1.4L13.4 12l5.3-5.3a1 1 0 0 0-1.4-1.4L12 10.6 6.7 5.3Z" /></svg>
          </button>
        </header>

        <div className="wg-body">
          {!group ? (
            <ul className="wg-grid">
              {groups.map((g) => (
                <li key={g.label}>
                  {g.url ? (
                    <a className="wg-tile" href={g.url} onClick={() => pick(g)}>
                      <span className="wg-ico"><Icon name={g.icon} /></span>
                      <span className="wg-tx"><b>{g.label}</b><small>{g.blurb}</small></span>
                      <Chevron />
                    </a>
                  ) : (
                    <button type="button" className="wg-tile" onClick={() => { setGroup(g); track("welcome_guide_category", { guide_category: g.label }); }}>
                      <span className="wg-ico"><Icon name={g.icon} /></span>
                      <span className="wg-tx"><b>{g.label}</b><small>{g.blurb}</small></span>
                      <Chevron />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <ul className="wg-list">
              {group.items.map((it) => (
                <li key={it.label}>
                  {DAISY.test(it.url) ? (
                    <button type="button" className="wg-item wg-live" data-daisy-open onClick={() => pick(group, it, { closeNow: true })}>
                      <span className="wg-ico"><Mic /></span>
                      <span className="wg-tx"><b>{it.label}</b><small>{it.blurb}</small></span>
                      <em>Live</em>
                    </button>
                  ) : (
                    <a className="wg-item" href={it.url} onClick={() => pick(group, it)}>
                      <span className="wg-tx"><b>{it.label}</b><small>{it.blurb}</small></span>
                      <Chevron />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="wg-foot">
          <div className="wg-cta">
            <span>Not sure where to start?</span>
            {daisyItem ? <button type="button" className="wg-link" data-daisy-open onClick={() => pick({ label: "Footer" }, daisyItem, { closeNow: true })}>Ask Daisy</button> : null}
            <a className="wg-link" href="/request-a-demo/" onClick={() => pick({ label: "Footer" }, { label: "Book a demo" })}>Book a free demo</a>
          </div>
          <div className="wg-meta">
            {config.trustLine ? <span className="wg-trust">{config.trustLine}</span> : <span />}
            <button type="button" className="wg-skip" onClick={() => close("skipped")}>{config.skipLabel || "Skip"}</button>
          </div>
        </footer>
      </section>
    </div>
  );
}

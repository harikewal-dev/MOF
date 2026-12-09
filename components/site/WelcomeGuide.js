"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Welcome guide: a small card (never a full-screen popup) that asks visitors what they are looking for
 * and takes them straight there. Skippable; once a visitor skips or picks, it stays away for 30 days.
 * The "#talk-to-daisy" option opens the Daisy voice widget instead of a page.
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

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13.3 5.3a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1 0 1.4l-6 6a1 1 0 1 1-1.4-1.4l4.3-4.3H4a1 1 0 1 1 0-2h13.6l-4.3-4.3a1 1 0 0 1 0-1.4Z" /></svg>
);
const Mic = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.91V20H8.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2H13v-2.59a6 6 0 0 0 5-5.91Z" /></svg>
);

export default function WelcomeGuide({ config }) {
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const hidden = String(config?.hideOn || "")
    .split(/\s+/)
    .filter(Boolean)
    .some((p) => path === p || path.startsWith(p.replace(/\/?$/, "/")));

  useEffect(() => {
    if (!config?.enabled || hidden || open || seenRecently()) return;
    const t = setTimeout(() => {
      if (seenRecently()) return;
      setOpen(true);
      track("welcome_guide_shown", {});
    }, Math.max(0, Number(config.delaySeconds ?? 4)) * 1000);
    return () => clearTimeout(t);
  }, [path, hidden, config, open]);

  // Step aside when the visitor opens Daisy, and close on Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (e.target.closest?.(".mof-daisy__launcher")) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") skip(); };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!open || hidden) return null;

  function skip() {
    remember("skipped");
    track("welcome_guide_skip", {});
    setOpen(false);
  }
  function choose(o) {
    remember("chosen");
    track("welcome_guide_choice", { guide_choice: o.label });
    setOpen(false);
  }

  return (
    <aside className="wg" aria-labelledby="wg-title">
      <div className="wg-head">
        <span className="wg-avatar" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 2.5a1 1 0 0 1 .95.68l1.6 4.8 4.8 1.6a1 1 0 0 1 0 1.9l-4.8 1.6-1.6 4.8a1 1 0 0 1-1.9 0l-1.6-4.8-4.8-1.6a1 1 0 0 1 0-1.9l4.8-1.6 1.6-4.8A1 1 0 0 1 12 2.5Zm7 13a.75.75 0 0 1 .71.51l.47 1.4 1.4.47a.75.75 0 0 1 0 1.42l-1.4.47-.47 1.4a.75.75 0 0 1-1.42 0l-.47-1.4-1.4-.47a.75.75 0 0 1 0-1.42l1.4-.47.47-1.4A.75.75 0 0 1 19 15.5Z" /></svg>
        </span>
        <div className="wg-heading">
          <p className="wg-kicker">Medical Office Force</p>
          <h2 id="wg-title" className="wg-title">{config.greeting}</h2>
        </div>
        <button type="button" className="wg-close" aria-label="Close" onClick={skip}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.7 5.3a1 1 0 0 0-1.4 1.4L10.6 12l-5.3 5.3a1 1 0 1 0 1.4 1.4l5.3-5.3 5.3 5.3a1 1 0 0 0 1.4-1.4L13.4 12l5.3-5.3a1 1 0 0 0-1.4-1.4L12 10.6 6.7 5.3Z" /></svg>
        </button>
      </div>
      {config.subtitle ? <p className="wg-sub">{config.subtitle}</p> : null}
      <ul className="wg-options">
        {(config.options || []).filter((o) => o?.label && o?.url).map((o) => {
          const daisy = /#talk-to-daisy$/.test(o.url);
          return (
            <li key={o.label}>
              {daisy ? (
                <button type="button" className="wg-opt wg-opt-live" data-daisy-open onClick={() => choose(o)}>
                  <Mic /><span>{o.label}</span><em>Try it live</em>
                </button>
              ) : (
                <a className="wg-opt" href={o.url} onClick={() => choose(o)}>
                  <span>{o.label}</span><Arrow />
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" className="wg-skip" onClick={skip}>{config.skipLabel || "Skip, I'll look around myself"}</button>
    </aside>
  );
}

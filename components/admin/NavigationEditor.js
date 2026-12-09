"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg, Tabs } from "./ui";

const clone = (x) => JSON.parse(JSON.stringify(x));
function move(arr, i, d) {
  const a = [...arr];
  const j = i + d;
  if (j < 0 || j >= a.length) return a;
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}

function Ctl({ list, i, onChange }) {
  return (
    <span className="a-row" style={{ gap: 4 }}>
      <button type="button" className="a-btn sm" title="Move up" onClick={() => onChange(move(list, i, -1))}>↑</button>
      <button type="button" className="a-btn sm" title="Move down" onClick={() => onChange(move(list, i, 1))}>↓</button>
      <button type="button" className="a-btn sm danger" title="Remove" onClick={() => onChange(list.filter((_, k) => k !== i))}>✕</button>
    </span>
  );
}

function LinkList({ links = [], onChange, withDesc }) {
  const upd = (i, k, v) => onChange(links.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  return (
    <div>
      {links.map((l, i) => (
        <div key={i} className={withDesc ? "a-inline3" : "a-inline"}>
          <input className="a-in" value={l.label} placeholder="Label" onChange={(e) => upd(i, "label", e.target.value)} />
          {withDesc ? <input className="a-in" value={l.desc || ""} placeholder="Short description" onChange={(e) => upd(i, "desc", e.target.value)} /> : null}
          <input className="a-in" value={l.href} placeholder="/page or https://…" onChange={(e) => upd(i, "href", e.target.value)} />
          <Ctl list={links} i={i} onChange={onChange} />
        </div>
      ))}
      <button type="button" className="a-btn sm" onClick={() => onChange([...links, { label: "New link", href: "/" }])}>+ Add link</button>
    </div>
  );
}

export default function NavigationEditor() {
  const [nav, setNav] = useState(null);
  const [defaults, setDefaults] = useState(null);
  const [tab, setTab] = useState("header");
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState(false);
  useEffect(() => { api("navigation").then((d) => { setNav(d.navigation); setDefaults(d.defaults); }).catch((e) => say("err", e.message)); }, []);
  if (!nav) return <><Msg msg={msg} /><p>Loading…</p></>;
  const patch = (fn) => { const n = clone(nav); fn(n); setNav(n); };

  async function save() {
    setBusy(true); say();
    try { await api("navigation", { method: "PUT", data: { navigation: nav } }); say("ok", "Saved. The header and footer are updated on every page."); } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }

  const items = nav.header.items || [];
  const setItems = (v) => patch((n) => { n.header.items = v; });
  return (
    <>
      <div className="a-head"><div><h1>Header & footer</h1><p>Menus, links and contact details shown on every page.</p></div>
        <div className="a-row"><button className="a-btn" onClick={() => { if (confirm("Reset all menus to the original template?")) setNav(clone(defaults)); }}>Reset to template</button><button className="a-btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save menus"}</button></div></div>
      <Msg msg={msg} />
      <Tabs value={tab} onChange={setTab} tabs={[["header", "Main menu"], ["topbar", "Top bar & buttons"], ["footer", "Footer columns"], ["legal", "Footer bottom"]]} />
      {tab === "header" ? (
        <>
          {items.map((it, i) => (
            <div className="a-list-item" key={i}>
              <div className="a-row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                <div className="a-row">
                  <select className="a-in" style={{ width: 170 }} value={it.type} onChange={(e) => patch((n) => {
                    const t = e.target.value; const cur = n.header.items[i];
                    n.header.items[i] = t === "link" ? { type: "link", label: cur.label, href: cur.href || "/" } : t === "dropdown" ? { type: "dropdown", label: cur.label, id: `dd-${i}`, links: cur.links || [] } : { type: "mega", label: cur.label, id: `dd-${i}`, columns: cur.columns || [], allLink: cur.allLink || { label: "", href: "" } };
                  })}>
                    <option value="link">Link</option><option value="dropdown">Dropdown</option><option value="mega">Mega menu (columns)</option>
                  </select>
                  <input className="a-in" style={{ width: 200 }} value={it.label} onChange={(e) => patch((n) => { n.header.items[i].label = e.target.value; })} />
                  {it.type === "link" ? <input className="a-in" style={{ width: 260 }} value={it.href} onChange={(e) => patch((n) => { n.header.items[i].href = e.target.value; })} /> : null}
                </div>
                <Ctl list={items} i={i} onChange={setItems} />
              </div>
              {it.type === "dropdown" ? <LinkList withDesc links={it.links} onChange={(v) => patch((n) => { n.header.items[i].links = v; })} /> : null}
              {it.type === "mega" ? (
                <>
                  {(it.columns || []).map((c, ci) => (
                    <div key={ci} className="a-card" style={{ marginBottom: 8 }}>
                      <div className="a-inline">
                        <input className="a-in" value={c.title} placeholder="Column title" onChange={(e) => patch((n) => { n.header.items[i].columns[ci].title = e.target.value; })} />
                        <input className="a-in" value={c.href} placeholder="Column link" onChange={(e) => patch((n) => { n.header.items[i].columns[ci].href = e.target.value; })} />
                        <Ctl list={it.columns} i={ci} onChange={(v) => patch((n) => { n.header.items[i].columns = v; })} />
                      </div>
                      <LinkList links={c.links} onChange={(v) => patch((n) => { n.header.items[i].columns[ci].links = v; })} />
                    </div>
                  ))}
                  <button type="button" className="a-btn sm" onClick={() => patch((n) => { n.header.items[i].columns.push({ title: "New column", href: "/", icon: "", links: [] }); })}>+ Add column</button>
                  <div className="a-inline" style={{ marginTop: 8 }}>
                    <input className="a-in" value={it.allLink?.label || ""} placeholder="Bottom link label" onChange={(e) => patch((n) => { n.header.items[i].allLink = { ...(n.header.items[i].allLink || {}), label: e.target.value }; })} />
                    <input className="a-in" value={it.allLink?.href || ""} placeholder="Bottom link URL" onChange={(e) => patch((n) => { n.header.items[i].allLink = { ...(n.header.items[i].allLink || {}), href: e.target.value }; })} />
                    <span />
                  </div>
                </>
              ) : null}
            </div>
          ))}
          <button type="button" className="a-btn" onClick={() => setItems([...items, { type: "link", label: "New item", href: "/" }])}>+ Add menu item</button>
        </>
      ) : null}
      {tab === "topbar" ? (
        <div className="a-grid a-g2">
          <div className="a-card">
            <h3>Top bar</h3>
            <Field label="Phone number (shown)"><input value={nav.topbar.phone} onChange={(e) => patch((n) => { n.topbar.phone = e.target.value; })} /></Field>
            <Field label="Phone link"><input value={nav.topbar.phoneHref} onChange={(e) => patch((n) => { n.topbar.phoneHref = e.target.value; })} /></Field>
            <Field label="Email"><input value={nav.topbar.email} onChange={(e) => patch((n) => { n.topbar.email = e.target.value; })} /></Field>
            <Field label="Right-hand links"><LinkList links={nav.topbar.right} onChange={(v) => patch((n) => { n.topbar.right = v; })} /></Field>
          </div>
          <div className="a-card">
            <h3>Logo & buttons</h3>
            <Field label="Header logo URL"><input value={nav.header.logo} onChange={(e) => patch((n) => { n.header.logo = e.target.value; })} /></Field>
            <Field label="Header button label"><input value={nav.header.cta.label} onChange={(e) => patch((n) => { n.header.cta.label = e.target.value; })} /></Field>
            <Field label="Header button link"><input value={nav.header.cta.href} onChange={(e) => patch((n) => { n.header.cta.href = e.target.value; })} /></Field>
            <Field label="Floating button label"><input value={nav.floating.label} onChange={(e) => patch((n) => { n.floating.label = e.target.value; })} /></Field>
            <Field label="Floating button link" hint="(leave empty to hide the button)"><input value={nav.floating.href} onChange={(e) => patch((n) => { n.floating.href = e.target.value; })} /></Field>
          </div>
        </div>
      ) : null}
      {tab === "footer" ? (
        <>
          <div className="a-card">
            <Field label="Footer logo URL"><input value={nav.footer.logo} onChange={(e) => patch((n) => { n.footer.logo = e.target.value; })} /></Field>
            <Field label="About text"><textarea rows={2} value={nav.footer.about} onChange={(e) => patch((n) => { n.footer.about = e.target.value; })} /></Field>
            <Field label="Badges" hint="(one per line)"><textarea rows={3} value={(nav.footer.badges || []).join("\n")} onChange={(e) => patch((n) => { n.footer.badges = e.target.value.split("\n").filter(Boolean); })} /></Field>
            <Field label="Address"><input value={nav.footer.address} onChange={(e) => patch((n) => { n.footer.address = e.target.value; })} /></Field>
          </div>
          {(nav.footer.columns || []).map((col, ci) => (
            <div className="a-list-item" key={ci}>
              <div className="a-row" style={{ justifyContent: "space-between" }}><b>Column {ci + 1}</b><Ctl list={nav.footer.columns} i={ci} onChange={(v) => patch((n) => { n.footer.columns = v; })} /></div>
              {col.map((g, gi) => (
                <div key={gi} className="a-card" style={{ margin: "8px 0" }}>
                  <div className="a-inline"><input className="a-in" value={g.title} onChange={(e) => patch((n) => { n.footer.columns[ci][gi].title = e.target.value; })} /><span /><Ctl list={col} i={gi} onChange={(v) => patch((n) => { n.footer.columns[ci] = v; })} /></div>
                  <LinkList links={g.links} onChange={(v) => patch((n) => { n.footer.columns[ci][gi].links = v; })} />
                </div>
              ))}
              <button type="button" className="a-btn sm" onClick={() => patch((n) => { n.footer.columns[ci].push({ title: "New group", links: [] }); })}>+ Add group to this column</button>
            </div>
          ))}
          <button type="button" className="a-btn" onClick={() => patch((n) => { n.footer.columns.push([{ title: "New group", links: [] }]); })}>+ Add column</button>
        </>
      ) : null}
      {tab === "legal" ? (
        <div className="a-card">
          <Field label="Bottom links (legal, careers, blog…)"><LinkList links={nav.footer.legal} onChange={(v) => patch((n) => { n.footer.legal = v; })} /></Field>
          <Field label="Copyright line" hint="(the year is added automatically)"><input value={nav.footer.copyright} onChange={(e) => patch((n) => { n.footer.copyright = e.target.value; })} /></Field>
        </div>
      ) : null}
    </>
  );
}

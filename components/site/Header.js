import { withSlash } from "@/lib/urls";
import { PhoneIcon } from "./Icons";

export default function Header({ nav }) {
  const t = nav.topbar || {};
  const h = nav.header || {};
  return (
    <>
      <a className="skip" href="#main">Skip to main content</a>
      <div className="topbar">
        <div className="wrap">
          <div className="tb-left">
            {t.phone ? (
              <a href={t.phoneHref || `tel:${t.phone}`}>
                <PhoneIcon style={{ display: "inline", verticalAlign: "-3px" }} />&nbsp;Call {t.phone}
              </a>
            ) : null}
            {t.email ? <a className="tb-hide" href={`mailto:${t.email}`}>{t.email}</a> : null}
          </div>
          <div className="tb-left">
            {(t.right || []).map((l, i) => (
              <a key={i} className={i === 0 ? "tb-hide" : undefined} href={withSlash(l.href)} rel={/^https?:/.test(l.href) ? "noopener" : undefined}>{l.label}</a>
            ))}
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="wrap">
          <a className="brand" href="/" aria-label="Medical Office Force home">
            <img src={h.logo} alt={h.logoAlt || "Medical Office Force logo"} width="197" height="56" style={{ height: 56, width: "auto" }} />
          </a>
          <nav className="nav" id="site-nav" aria-label="Main">
            {(h.items || []).map((item, i) => {
              if (item.type === "mega") {
                const id = item.id || `dd-${i}`;
                return (
                  <div className="nav-dd" key={i}>
                    <button type="button" aria-expanded="false" aria-controls={id}>{item.label}</button>
                    <div className="dd-menu mega" id={id}>
                      {(item.columns || []).map((c, j) => (
                        <div className="mega-col" key={j}>
                          <a className="mega-head" href={withSlash(c.href)}>
                            {c.icon ? <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: c.icon }} /> : null} {c.title}
                          </a>
                          {(c.links || []).map((l, k) => <a key={k} href={withSlash(l.href)}>{l.label}</a>)}
                        </div>
                      ))}
                      {item.allLink?.href ? <a className="mega-all" href={withSlash(item.allLink.href)}>{item.allLink.label}</a> : null}
                    </div>
                  </div>
                );
              }
              if (item.type === "dropdown") {
                const id = item.id || `dd-${i}`;
                return (
                  <div className="nav-dd" key={i}>
                    <button type="button" aria-expanded="false" aria-controls={id}>{item.label}</button>
                    <div className="dd-menu" id={id}>
                      {(item.links || []).map((l, k) => (
                        <a key={k} href={withSlash(l.href)}><b>{l.label}</b>{l.desc ? <span>{l.desc}</span> : null}</a>
                      ))}
                    </div>
                  </div>
                );
              }
              return <a key={i} href={withSlash(item.href)}>{item.label}</a>;
            })}
            {h.cta?.href ? <a className="btn btn-primary nav-mobile-cta" href={withSlash(h.cta.href)}>{h.cta.label}</a> : null}
          </nav>
          <div className="header-cta">
            {h.cta?.href ? <a className="btn btn-primary" href={withSlash(h.cta.href)}>{h.cta.label}</a> : null}
            <button className="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Open menu"><span></span></button>
          </div>
        </div>
      </header>
    </>
  );
}

import { withSlash } from "@/lib/urls";
import { PhoneIcon, MailIcon, PinIcon, CalendarIcon } from "./Icons";

function Group({ g }) {
  return (
    <div className="f-group">
      <h3 className="f-title">{g.title}</h3>
      <ul className="f-list">
        {(g.links || []).map((l, i) => (
          <li key={i}><a href={withSlash(l.href)} rel={/^https?:/.test(l.href) ? "noopener" : undefined}>{l.label}</a></li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer({ nav }) {
  const f = nav.footer || {};
  const t = nav.topbar || {};
  const year = new Date().getFullYear();
  return (
    <>
      <footer className="site-footer">
        <div className="wrap">
          <div className="f-top">
            <div className="f-brand">
              <img className="f-logo" src={f.logo} alt="Medical Office Force logo" width="200" height="57" loading="lazy" />
              <p className="f-about">{f.about}</p>
              <ul className="f-badges">{(f.badges || []).map((b, i) => <li key={i}>{b}</li>)}</ul>
            </div>
            <div className="f-contact">
              <h3 className="f-title">Talk to us</h3>
              <ul className="f-contact-list">
                {t.phone ? <li><span className="f-ico"><PhoneIcon size={18} /></span><span><a href={t.phoneHref || `tel:${t.phone}`}>{t.phone}</a></span></li> : null}
                {t.email ? <li><span className="f-ico"><MailIcon /></span><span><a href={`mailto:${t.email}`}>{t.email}</a></span></li> : null}
                {f.address ? <li><span className="f-ico"><PinIcon /></span><span>{f.address}</span></li> : null}
              </ul>
              {f.cta?.href ? <a className="btn btn-primary" href={withSlash(f.cta.href)}>{f.cta.label}</a> : null}
            </div>
          </div>
          <div className="f-links">
            {(f.columns || []).map((col, i) =>
              col.length === 1 ? <Group key={i} g={col[0]} /> : (
                <div className="f-col" key={i}>{col.map((g, j) => <Group key={j} g={g} />)}</div>
              )
            )}
          </div>
          <div className="f-bottom">
            <ul className="f-legal">{(f.legal || []).map((l, i) => <li key={i}><a href={withSlash(l.href)}>{l.label}</a></li>)}</ul>
            <p className="f-copy">&copy; {year} {f.copyright}</p>
          </div>
        </div>
      </footer>
      {nav.floating?.href ? (
        <div className="float-demo"><a className="btn btn-primary" href={withSlash(nav.floating.href)}><CalendarIcon /> {nav.floating.label}</a></div>
      ) : null}
      <div className="mobile-bar">
        <a className="btn btn-ghost" href={t.phoneHref || `tel:${t.phone}`}><PhoneIcon size={18} /> {nav.mobileBar?.callLabel || "Call"}</a>
        <a className="btn btn-primary" href={withSlash(nav.mobileBar?.ctaHref || "/request-a-demo/")}>{nav.mobileBar?.ctaLabel || "Book a Demo"}</a>
      </div>
    </>
  );
}

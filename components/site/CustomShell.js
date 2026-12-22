import Tracking from "./Tracking";
import RawHtml from "./RawHtml";
import { getTracking } from "@/lib/content";
import { siteIndexable } from "@/lib/site";
import { slashLinks } from "@/lib/urls";

/**
 * Page frame for a site with its own design (Sites → Design): the site's stylesheet, header and footer
 * around the page content. Code snippets and tracking never run in a dashboard preview (on the MOF address),
 * so a site's code can't act on the dashboard.
 */
export default async function CustomShell({ site, children }) {
  const t = site.theme || {};
  const tracking = await getTracking();
  const preview = !!site.previewing;
  const live = siteIndexable(site);
  const tags = !preview && (live || tracking.testOnStaging);
  const consent = tags && tracking.consentMode !== false && (tracking.gtmId || tracking.ga4Id)
    ? "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=window.gtag||gtag;gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500});"
    : "";
  return (
    <>
      <link rel="stylesheet" precedence="default" href="/assets/base.css" />
      {t.fontsHref && /^https:\/\//.test(t.fontsHref) ? <link rel="stylesheet" precedence="default" href={t.fontsHref} /> : null}
      {t.css ? <style precedence="site-theme" href={`theme-${site.id}-${String(t.css.length)}`}>{t.css}</style> : null}
      {t.favicon ? <link rel="icon" href={t.favicon} /> : null}
      {tracking.googleVerification ? <meta name="google-site-verification" content={tracking.googleVerification} /> : null}
      {tracking.bingVerification ? <meta name="msvalidate.01" content={tracking.bingVerification} /> : null}
      {tracking.facebookVerification ? <meta name="facebook-domain-verification" content={tracking.facebookVerification} /> : null}
      {preview ? (
        site.shared
          ? <div className="site-preview-bar">Preview of <b>{site.name}</b>. This website isn't live yet; it was shared with you privately. <a href="/share/exit/">Close preview</a></div>
          : <div className="site-preview-bar">Preview of <b>{site.name}</b>. Only signed-in team members see this. <a href="/api/admin/sites/preview?id=0">Back to Medical Office Force</a></div>
      ) : null}
      <a className="skip-link" href="#main">Skip to content</a>
      {t.headerHtml ? <div className="site-header-html" dangerouslySetInnerHTML={{ __html: slashLinks(t.headerHtml) }} /> : null}
      {children}
      {t.footerHtml ? <div className="site-footer-html" dangerouslySetInnerHTML={{ __html: slashLinks(t.footerHtml) }} /> : null}
      {consent ? <script dangerouslySetInnerHTML={{ __html: consent }} /> : null}
      {tags ? <Tracking t={tracking} /> : null}
      {!preview && t.headHtml ? <RawHtml html={t.headHtml} target="head" /> : null}
      {!preview && t.bodyEndHtml ? <RawHtml html={t.bodyEndHtml} /> : null}
    </>
  );
}

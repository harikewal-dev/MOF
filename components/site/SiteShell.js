import Script from "next/script";
import Header from "./Header";
import Footer from "./Footer";
import Tracking from "./Tracking";
import DaisyWidget from "./DaisyWidget";
import WelcomeGuide from "./WelcomeGuide";
import { getSetting } from "@/lib/settings";
import { getNavigation, getTracking } from "@/lib/content";
import { siteUrl } from "@/lib/content";
import { currentSite, siteIndexable } from "@/lib/site";
import CustomShell from "./CustomShell";

/** Medical Office Force company details for Google (as on the WordPress site). */
const MOF_ORG = (base, nav) => ({
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": base + "/#organization",
    name: "Medical Office Force",
    legalName: "Medical Office Force LLC",
    alternateName: "Medical AI & RCM Solutions",
    url: base + "/",
    logo: nav.header?.logo ? new URL(nav.header.logo, base).href : undefined,
    description:
      "Medical Office Force provides HIPAA-compliant AI automation and end-to-end revenue cycle solutions to help clinics thrive. From 24/7 AI voice agents and remote patient monitoring to expert medical billing and digital marketing, we simplify your practice operations so you can focus on patient care",
    email: "contact@medicalofficeforce.com",
    address: { "@type": "PostalAddress", streetAddress: "2005 Prince Ave", addressLocality: "Athens", addressRegion: "GA", postalCode: "30606", addressCountry: "US" },
    sameAs: [
      "https://www.facebook.com/people/Medical-Office-Force/61568763342663/",
      "https://x.com/MedicalofForce",
      "https://www.youtube.com/@medicalofficeforce",
      "https://www.linkedin.com/company/medical-office-force-llc/",
    ],
    contactPoint: { "@type": "ContactPoint", telephone: "+1-877-581-8810", contactType: "Customer Support", areaServed: "US", availableLanguage: "English" },
  });

export default async function SiteShell({ children }) {
  const site = await currentSite();
  // Sites with their own design get their own header, footer and stylesheet.
  if (site.theme?.mode === "custom") return <CustomShell site={site}>{children}</CustomShell>;
  const [nav, tracking, guide] = await Promise.all([getNavigation(), getTracking(), getSetting("guide").catch(() => null)]);
  // Analytics and ad tags run only on the live site, so staging and preview visits are not counted.
  const live = siteIndexable(site);
  // Never in a dashboard preview of another site, so that site's code can't run on the dashboard address.
  const tags = !site.previewing && (live || tracking.testOnStaging);
  // Google consent mode, as on the WordPress site: cookies are denied until CookieYes records the visitor's choice.
  // Inline in the HTML so it runs before Google's tags load.
  const consent = tags && tracking.consentMode !== false
    ? "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=window.gtag||gtag;gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500});"
    : "";
  const base = await siteUrl();
  const org = site.is_default ? MOF_ORG(base, nav) : { "@context": "https://schema.org", "@type": "Organization", "@id": base + "/#organization", name: site.name, url: base + "/" };
  const website = { "@context": "https://schema.org", "@type": "WebSite", "@id": base + "/#website", url: base + "/", name: site.name, publisher: { "@id": base + "/#organization" }, inLanguage: "en-US" };

  return (
    <>
      {/* Outfit, the font of Dr. Agrawal's reference pages, served from this site (no request to Google). */}
      <link rel="preload" href="/assets/fonts/outfit-latin.woff2" as="font" type="font/woff2" crossOrigin="" />
      <link rel="stylesheet" precedence="default" href="/assets/site.css" />
      <link rel="stylesheet" precedence="default" href="/assets/cms.css" />
      <link rel="stylesheet" precedence="default" href="/assets/ui.css" />
      {tracking.googleVerification ? <meta name="google-site-verification" content={tracking.googleVerification} /> : null}
      {tracking.facebookVerification ? <meta name="facebook-domain-verification" content={tracking.facebookVerification} /> : null}
      {tracking.ahrefsVerification ? <meta name="ahrefs-site-verification" content={tracking.ahrefsVerification} /> : null}
      {tracking.bingVerification ? <meta name="msvalidate.01" content={tracking.bingVerification} /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }} />
      {site.previewing ? <div className="site-preview-bar" style={{ position: "sticky", top: 0, zIndex: 1000, background: "#111827", color: "#fff", fontSize: 14, padding: "8px 16px", textAlign: "center" }}>Preview of <b>{site.name}</b>. {site.shared ? <>This website isn't live yet; it was shared with you privately. <a style={{ color: "#93c5fd" }} href="/share/exit/">Close preview</a></> : <>Only signed-in team members see this. <a style={{ color: "#93c5fd" }} href="/api/admin/sites/preview?id=0">Back to Medical Office Force</a></>}</div> : null}
      <Header nav={nav} />
      {children}
      <Footer nav={nav} />
      <DaisyWidget />
      {guide?.enabled ? <WelcomeGuide config={guide} /> : null}
      <Script src="/assets/integration-config.js" strategy="afterInteractive" />
      <Script src="/assets/site.js" strategy="afterInteractive" />
      {tags && /^GTM-[A-Z0-9]+$/.test(tracking.gtmId || "") ? (
        <noscript><iframe src={`https://www.googletagmanager.com/ns.html?id=${tracking.gtmId}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} /></noscript>
      ) : null}
      {consent ? <script dangerouslySetInnerHTML={{ __html: consent }} /> : null}
      {tags ? <Tracking t={tracking} /> : null}
    </>
  );
}

import Script from "next/script";
import Header from "./Header";
import Footer from "./Footer";
import Tracking from "./Tracking";
import { getNavigation, getTracking } from "@/lib/content";
import { siteUrl } from "@/lib/settings";

export default async function SiteShell({ children }) {
  const [nav, tracking] = await Promise.all([getNavigation(), getTracking()]);
  const org = {
    "@context": "https://schema.org",
    "@type": ["Organization", "ProfessionalService"],
    "@id": siteUrl() + "/#organization",
    name: "Medical Office Force, LLC",
    alternateName: "Medical Office Force",
    url: siteUrl(),
    logo: nav.header?.logo,
    telephone: "+1-877-581-8810",
    email: "contact@medicalofficeforce.com",
    address: { "@type": "PostalAddress", streetAddress: "2005 Prince Ave", addressLocality: "Athens", addressRegion: "GA", postalCode: "30606", addressCountry: "US" },
  };
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@500;600;700&display=swap" />
      <link rel="stylesheet" precedence="default" href="/assets/site.css" />
      <link rel="stylesheet" precedence="default" href="/assets/cms.css" />
      {tracking.googleVerification ? <meta name="google-site-verification" content={tracking.googleVerification} /> : null}
      {tracking.facebookVerification ? <meta name="facebook-domain-verification" content={tracking.facebookVerification} /> : null}
      {tracking.ahrefsVerification ? <meta name="ahrefs-site-verification" content={tracking.ahrefsVerification} /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org) }} />
      <Header nav={nav} />
      {children}
      <Footer nav={nav} />
      <Script src="/assets/integration-config.js" strategy="afterInteractive" />
      <Script src="/assets/site.js" strategy="afterInteractive" />
      <Tracking t={tracking} />
    </>
  );
}

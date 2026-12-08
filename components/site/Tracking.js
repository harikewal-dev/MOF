"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import RawHtml from "./RawHtml";

const ok = (v) => /^[A-Za-z0-9_-]+$/.test(v || "");

/** Loads the site's analytics and ad tags. Ad pixels are skipped on paths listed as patient-facing. */
export default function Tracking({ t }) {
  const pathname = usePathname() || "/";
  const excluded = String(t.adPixelExcludedPaths || "")
    .split(/\s+/)
    .filter(Boolean)
    .some((p) => pathname === p || pathname.startsWith(p.replace(/\/$/, "") + "/"));
  const ads = !excluded;
  const gtagIds = [t.ga4Id, ads ? t.googleAdsId : ""].filter(ok);
  return (
    <>
      {ok(t.gtmId) ? (
        <Script id="gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${t.gtmId}');`}</Script>
      ) : null}
      {gtagIds.length ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gtagIds[0]}`} strategy="afterInteractive" />
          <Script id="gtag-init" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());${gtagIds.map((id) => `gtag('config','${id}');`).join("")}`}</Script>
        </>
      ) : null}
      {ads && /^\d+$/.test(t.metaPixelId || "") ? (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${t.metaPixelId}');fbq('track','PageView');`}</Script>
      ) : null}
      {ok(t.clarityId) ? (
        <Script id="clarity" strategy="afterInteractive">{`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${t.clarityId}");`}</Script>
      ) : null}
      {/^https:\/\//.test(t.cookieyesSrc || "") ? <Script id="cookieyes" src={t.cookieyesSrc} strategy="afterInteractive" /> : null}
      {t.headHtml ? <RawHtml html={t.headHtml} target="head" /> : null}
      {t.bodyHtml ? <RawHtml html={t.bodyHtml} target="body" /> : null}
    </>
  );
}

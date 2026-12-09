import Script from "next/script";
import { getSetting } from "@/lib/settings";

/**
 * "Talk to Daisy" voice widget, moved from the WordPress plugin mof-daisy-widget (same look, text and behaviour).
 * The visitor gives their name and phone, the lead is saved (/api/daisy-lead), then they talk with Daisy (Vapi) in the browser.
 * Any link to #talk-to-daisy, or an element with data-daisy-open, opens it too.
 */
const MARKUP = "<div id=\"mof-daisy\" class=\"mof-daisy\">\n<button type=\"button\" class=\"mof-daisy__launcher\" aria-controls=\"mof-daisy-panel\" aria-expanded=\"false\">\n<svg class=\"mof-daisy__icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.91V20H8.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2H13v-2.59a6 6 0 0 0 5-5.91Z\"/></svg>\n<span class=\"mof-daisy__launcher-label\">Talk to Daisy</span>\n</button>\n<section id=\"mof-daisy-panel\" class=\"mof-daisy__panel\" role=\"dialog\" aria-labelledby=\"mof-daisy-title\" hidden>\n<header class=\"mof-daisy__header\">\n<span class=\"mof-daisy__avatar\" aria-hidden=\"true\">D</span>\n<div class=\"mof-daisy__heading\">\n<h2 id=\"mof-daisy-title\" class=\"mof-daisy__title\">Daisy</h2>\n<p class=\"mof-daisy__subtitle\"><span class=\"mof-daisy__dot\" aria-hidden=\"true\"></span>Medical Office Force AI assistant</p>\n</div>\n<button type=\"button\" class=\"mof-daisy__close\" aria-label=\"Close\">\n<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M6.7 5.3a1 1 0 0 0-1.4 1.4L10.6 12l-5.3 5.3a1 1 0 1 0 1.4 1.4l5.3-5.3 5.3 5.3a1 1 0 0 0 1.4-1.4L13.4 12l5.3-5.3a1 1 0 0 0-1.4-1.4L12 10.6 6.7 5.3Z\"/></svg>\n</button>\n</header>\n<form class=\"mof-daisy__body mof-daisy__form\" novalidate>\n<p class=\"mof-daisy__intro\">Tell us who you are, then talk with Daisy by voice about our services. It takes about a minute.</p>\n<label class=\"mof-daisy__label\" for=\"mof-daisy-name\">Name</label>\n<input id=\"mof-daisy-name\" class=\"mof-daisy__input\" name=\"name\" type=\"text\" autocomplete=\"name\" maxlength=\"100\" required>\n<label class=\"mof-daisy__label\" for=\"mof-daisy-phone\">Phone number</label>\n<input id=\"mof-daisy-phone\" class=\"mof-daisy__input\" name=\"phone\" type=\"tel\" autocomplete=\"tel\" inputmode=\"tel\" maxlength=\"20\" placeholder=\"(555) 555-5555\" required>\n<div class=\"mof-daisy__trap\" aria-hidden=\"true\">\n<label for=\"mof-daisy-website\">Website</label>\n<input id=\"mof-daisy-website\" name=\"company_website\" type=\"text\" tabindex=\"-1\" autocomplete=\"off\">\n</div>\n<p class=\"mof-daisy__error\" role=\"alert\"></p>\n<button type=\"submit\" class=\"mof-daisy__button mof-daisy__button--primary mof-daisy__continue\">Continue</button>\n<p class=\"mof-daisy__fineprint\">By continuing, you agree that Medical Office Force may contact you at this number about our services. Calls with Daisy may be recorded.</p>\n</form>\n<div class=\"mof-daisy__body mof-daisy__call\" hidden>\n<p class=\"mof-daisy__greeting\"></p>\n<p class=\"mof-daisy__status\" role=\"status\" aria-live=\"polite\"></p>\n<div class=\"mof-daisy__actions\">\n<button type=\"button\" class=\"mof-daisy__button mof-daisy__button--primary mof-daisy__start\">Start call</button>\n<button type=\"button\" class=\"mof-daisy__button mof-daisy__button--secondary mof-daisy__mute\" aria-pressed=\"false\" hidden>Mute</button>\n<button type=\"button\" class=\"mof-daisy__button mof-daisy__button--danger mof-daisy__end\" hidden>End call</button>\n</div>\n<button type=\"button\" class=\"mof-daisy__link mof-daisy__edit\">Not you? Edit your details</button>\n</div>\n</section>\n</div>";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function DaisyWidget() {
  const s = await getSetting("daisy").catch(() => null);
  if (!s || s.enabled === false || !UUID.test(s.publicKey || "") || !UUID.test(s.assistantId || "")) return null;
  const config = {
    publicKey: s.publicKey,
    assistantId: s.assistantId,
    leadUrl: "/api/daisy-lead",
    // Pinned on purpose: an unpinned CDN address silently changes the code on the live site.
    sdkUrl: "https://cdn.jsdelivr.net/npm/@vapi-ai/web@2.7.1/+esm",
    supportPhone: s.supportPhone || "(877) 581-2599",
  };
  const boot = `window.MOF_DAISY = ${JSON.stringify(config).replace(/</g, "\\u003c")};`;
  return (
    <>
      <link rel="stylesheet" precedence="default" href="/assets/daisy/daisy-widget.css" />
      <div dangerouslySetInnerHTML={{ __html: MARKUP }} />
      <script dangerouslySetInnerHTML={{ __html: boot }} />
      <Script id="mof-daisy-js" src="/assets/daisy/daisy-widget.js" strategy="afterInteractive" />
    </>
  );
}

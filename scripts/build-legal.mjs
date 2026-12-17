// Builds the three legal pages the footer links to but that did not exist yet:
// /business-associate-agreement/, /cookies-policy/ and /disclaimer/.
// Same layout as /privacy-policy/ and /terms-of-use/. Plain-language summaries; they should be reviewed by counsel.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const UPDATED = "December 18, 2026";
const CONTACT = '<a href="mailto:contact@medicalofficeforce.com">contact@medicalofficeforce.com</a> or <a href="tel:+1-877-581-8810">877-581-8810</a>';

const page = (crumb, h1, lead, body) => `<section class="page-hero" style="padding-bottom:40px">
  <div class="wrap">
    <div class="hero-text">
      <nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">${crumb}</li></ol></nav>
      <h1>${h1}</h1>
      <p class="lead">${lead}</p>
    </div>
  </div>
</section>
<section style="padding-top:8px">
  <div class="wrap">
    <div class="legal-content" style="max-width:860px">
      <p style="margin:0 0 24px;color:var(--mute,#46526B)">Last updated: ${UPDATED}</p>
${body}
    </div>
  </div>
</section>`;
const h2 = (t) => `      <h2 style="font-size:1.55rem;margin:36px 0 12px">${t}</h2>`;
const p = (t) => `      <p style="margin:0 0 16px">${t}</p>`;
const ul = (items) => `      <ul style="margin:0 0 16px;padding-left:22px">${items.map((t) => `<li style="margin:0 0 8px">${t}</li>`).join("")}</ul>`;

const PAGES = {
  "business-associate-agreement": {
    title: "Business Associate Agreement",
    meta_title: "Business Associate Agreement (BAA) | Medical Office Force",
    meta_description: "Medical Office Force signs a HIPAA Business Associate Agreement with every practice before we see any patient information. Here is what it covers.",
    html: page("Business Associate Agreement", "Business Associate Agreement", "We sign a HIPAA Business Associate Agreement (BAA) with every practice before we see any patient information. This page explains what that agreement covers and how to get a copy.", [
      h2("Why a BAA comes first"),
      p("Under HIPAA, a company that handles protected health information (PHI) for a medical practice is a business associate of that practice. HIPAA requires a written Business Associate Agreement between them. We sign one with your practice before we receive any login, file, call recording or other information that contains PHI."),
      h2("What our BAA covers"),
      ul([
        "We use and disclose PHI only to provide the services in your agreement, or as the law requires.",
        "We protect PHI with administrative, physical and technical safeguards, as the HIPAA Security Rule requires.",
        "We tell you about any breach of unsecured PHI, and any security incident, within the time set in the agreement.",
        "Anyone we work with who handles your PHI must agree in writing to the same protections.",
        "We help you respond to patient requests to see, copy or correct their records, and keep a record of disclosures where HIPAA requires it.",
        "We make our practices available to the U.S. Department of Health and Human Services if it asks, to show compliance.",
        "When our services end, we return or destroy your PHI as the agreement requires. If that is not possible, the protections continue for as long as we hold it.",
      ]),
      h2("How we limit access"),
      p("Our team sees only the information needed for the work you ask us to do. Each person uses their own login, never a shared password, and access is removed as soon as it is no longer needed."),
      h2("Getting a copy"),
      p(`You are welcome to review our Business Associate Agreement, with your lawyer if you like, before you sign anything else. To request a copy, contact us at ${CONTACT}.`),
      h2("Patients"),
      p("We work for medical practices, not directly with patients. If you have a question about your own health information, please contact your doctor's office. In an emergency, call 911."),
      p('This page is a plain-language summary. The signed agreement between Medical Office Force and your practice sets the actual terms. See also our <a href="/privacy-policy/">Privacy Policy</a>.'),
    ].join("\n")),
  },
  "cookies-policy": {
    title: "Cookies Policy",
    meta_title: "Cookies Policy | Medical Office Force",
    meta_description: "How the Medical Office Force website uses cookies and similar technologies, and how you can control them.",
    html: page("Cookies Policy", "Cookies Policy", "This policy explains how the Medical Office Force website uses cookies and similar technologies, and the choices you have.", [
      h2("What cookies are"),
      p("Cookies are small text files a website saves in your browser. Similar technologies, such as local storage and tracking pixels, work in much the same way. They let a site remember things between visits and understand how it is used."),
      h2("How we use them"),
      p("Depending on the tools switched on at the time you visit, our website may use the following kinds:"),
      ul([
        "<b>Strictly necessary.</b> Needed for the site to work, for example to keep our staff signed in to the website's editing tools and to protect forms from spam. These cannot be switched off.",
        "<b>Preferences.</b> Remember choices you make, such as closing the welcome guide, so you are not asked again. These are kept in your browser's local storage and are not sent to us.",
        "<b>Analytics.</b> Help us understand which pages are useful and where the site could be clearer, for example Google Analytics and Microsoft Clarity. They tell us about visits in general, not who you are.",
        "<b>Advertising.</b> Help us measure whether our ads work, for example Google Ads and the Meta pixel. We do not load advertising tags on pages meant for patients.",
      ]),
      h2("Your choices"),
      p("Where a cookie banner is shown, you can accept or decline cookies that are not strictly necessary, and change your choice at any time. You can also block or delete cookies in your browser settings. Blocking strictly necessary cookies may stop parts of the site from working."),
      h2("Forms and patient information"),
      p("Please do not enter patient information in any form on this website. Our forms are for practices to contact us. They are sent over a secure connection and handled as described in our <a href=\"/privacy-policy/\">Privacy Policy</a>."),
      h2("Questions"),
      p(`If you have questions about this policy, contact us at ${CONTACT}.`),
    ].join("\n")),
  },
  disclaimer: {
    title: "Disclaimer",
    meta_title: "Disclaimer | Medical Office Force",
    meta_description: "Important information about the content on the Medical Office Force website: no medical or legal advice, example numbers, results and third-party information.",
    html: page("Disclaimer", "Disclaimer", "Please read this before relying on anything on our website.", [
      h2("No medical advice"),
      p("Medical Office Force provides business services to medical practices. Nothing on this website is medical advice, and we do not diagnose, treat or triage patients. Our AI receptionist answers questions about a practice's office, books visits and takes messages. It never gives medical advice, and callers with an emergency are told to call 911."),
      p("<b>Patients:</b> please contact your own doctor's office about your care. In an emergency, call 911."),
      h2("No legal, tax or financial advice"),
      p("Information on this website about HIPAA, billing rules, payer policies, prices or reimbursement is general information. It is not legal, tax or financial advice. Please speak with your own advisers about your situation."),
      h2("Examples and estimates"),
      p("Calculators, sample reports, demos and other numbers on this website are examples or estimates to help you think about your practice. They are not promises. Results such as collections, denial rates, unpaid claims, no-show rates, new patients and search rankings depend on your payers, patients, records, market and many other things outside our control. No specific result is guaranteed."),
      h2("Prices and terms"),
      p("Prices on this website are starting prices. Your written agreement with Medical Office Force sets the actual prices and terms, and it takes priority over anything on this website."),
      h2("Information about other companies"),
      p("Where we compare our services with other companies, the information comes from those companies' public websites on the date shown, and may have changed since. Please ask each company for a written quote. Product names and trademarks belong to their owners, and we are not connected with them."),
      h2("Client stories"),
      p("Client stories and reviews describe the experience of particular practices. Your experience may be different."),
      h2("Links to other websites"),
      p("Links to other websites are provided for convenience. We are not responsible for their content or privacy practices."),
      h2("Questions"),
      p(`If anything here is unclear, contact us at ${CONTACT}. See also our <a href="/terms-of-use/">Terms of Use</a> and <a href="/privacy-policy/">Privacy Policy</a>.`),
    ].join("\n")),
  },
};
fs.writeFileSync(path.join(root, "content", "legal-pages.json"), JSON.stringify(PAGES, null, 1));
console.log("legal pages:", Object.keys(PAGES).join(", "));

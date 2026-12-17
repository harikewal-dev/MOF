#!/usr/bin/env node
/**
 * Builds the homepage (content/pages.json → "home") from lib/practice-problems.js, keeping the FAQ,
 * testimonials and booking form sections of the current homepage exactly as they are.
 *   node scripts/build-home.mjs
 * The result also lands in content/home-v2.html, which the seed uses to update an existing site once.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PROBLEMS, CONTACT } from "../lib/practice-problems.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pagesFile = path.join(root, "content", "pages.json");
const pages = JSON.parse(fs.readFileSync(pagesFile, "utf8"));
const home = pages.find((p) => p.slug === "home");
const oldHtml = fs.existsSync(path.join(root, "content", "home-v1.html"))
  ? fs.readFileSync(path.join(root, "content", "home-v1.html"), "utf8")
  : home.html;
if (!fs.existsSync(path.join(root, "content", "home-v1.html"))) fs.writeFileSync(path.join(root, "content", "home-v1.html"), oldHtml);

const sections = oldHtml.split(/(?=<section)/);
const keep = (re) => {
  const s = sections.find((x) => re.test(x));
  if (!s) throw new Error(`Section not found: ${re}`);
  return s.trim();
};
const faq = keep(/^<section id="faq"/).replace("<h2>Answers for practice owners</h2>", '<h2>Answers for <span class="hl">practice owners</span></h2>');
const book = keep(/^<section id="book"/).replace('<h2 style="font-size:1.7rem;margin-bottom:4px">Book a free consultation</h2>', '<h3 class="form-title">Book a free consultation</h3>').replace('<div class="center" style="margin-bottom:28px"><span class="eyebrow">Free consultation</span><h2>Tell us what you need. Pick a time.</h2>', '<div class="hp-head" style="margin-bottom:28px"><span class="eyebrow">Free consultation</span><h2>Tell us what you need. <span class="hl">Pick a time.</span></h2>');

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (name) => `<span class="ic ic-${name}" aria-hidden="true"></span>`;
const demoUrl = (p) => `/request-a-demo/?service=${p.service}&amp;problem=${p.id}#book`;

/* ---------- 1. Hero: headline, a real clinician's words and sample product screens ---------- */
const BLOB = "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/testimonials/";
const PHOTOS = {
  ruhnke: BLOB + "michelle-ruhnke-np-pN4Fpv43KsUWxQE2h0u2GjHUHjhAC3.jpg",
  ng: BLOB + "federico-ng-md-jd-rph-qOL0Ck9PDsurn7nGkRXCVkUDzL0Ztt.png",
  cooley: BLOB + "dr-melissa-cooley-dnp-fnp-c-0VzcPP77AiWaFlPg1RJ0GosbBq5GfI.png",
  peller: BLOB + "dr-alicia-sue-peller-md-ahz7RRHnUCQSazDUWsFa5gdIfxHrxP.jpg",
};
const bars = [38, 52, 47, 61, 58, 72, 80].map((h, i) => `<span style="height:${h}%"${i === 6 ? ' class="now"' : ""}></span>`).join("");
const claims = [
  ["48213", "BCBS", "Paid", "ok"],
  ["48214", "Aetna", "Eligible", "info"],
  ["48215", "Medicare", "Auth sent", "warn"],
].map(([n, payer, st, c]) => `<li><span class="dash-claim">Claim ${n}</span><span class="dash-payer">${payer}</span><span class="pill pill-${c}">${st}</span></li>`).join("");



/* ---------- 1. Hero: AI-first headline, stats row, people and a live example call ---------- */
const BU = "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/";
const CALLER = BU + "1796797369368--elderly-person-calling-doctor-videoconference-attend-consultation-using-mobile-phone-telemedicine-telehea-1024x576.webp";
const hero = `<section class="mx mx-hero hp-hero2">
<div class="wrap mx-hero-grid">
<div class="mx-hero-text">
<p class="hp-pill"><span class="hp-pill-dot" aria-hidden="true"></span><span>AI automation for independent practices</span></p>
<h1>AI runs your front office. <span class="hl">You run your practice.</span></h1>
<p class="mx-lead">AI answers every call, checks insurance before the visit and sends out clean claims, day and night. Our physician-led team handles anything that needs a person.</p>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Book my free AI demo</a><a class="mx-btn mx-big mx-out" href="${CONTACT.demoHref}" data-track="demo_line">${ic("phone")}<span>Test our AI: ${CONTACT.demoLine}</span></a></div>
<p class="hp-foot">${ic("check")}<span>Free 30-minute demo. BAA signed before we start.</span></p>
<dl class="hp-stats">
<div><dt>&lt;2 sec</dt><dd>Every call answered</dd></div>
<div><dt>24/7</dt><dd>Phones covered</dd></div>
<div><dt>30 days</dt><dd>Claims paid within</dd></div>
<div><dt>2&ndash;3 days</dt><dd>AI receptionist live</dd></div>
</dl>
</div>
<div class="hp-stage hp-voice" aria-label="A patient calling the practice, answered by Daisy, our AI receptionist">
<figure class="hp-stage-photo"><img src="${CALLER}" alt="An older patient calling his doctor's office on his phone" width="1024" height="576" fetchpriority="high">
<span class="hp-stage-badge"><span class="hc-ring" aria-hidden="true"></span><span>Incoming call, 6:42 PM</span></span></figure>
<div class="hp-console" role="img" aria-label="Daisy, the AI receptionist, on a live call: she books Thursday at 10 AM, verifies insurance and texts a confirmation">
<div class="hc-top"><span class="hc-orb" aria-hidden="true">${ic("sparkles")}</span><div class="hc-who"><b>Daisy</b><small>AI receptionist, on a live call</small></div><span class="hc-timer"><span class="hc-rec" aria-hidden="true"></span>01:24</span></div>
<div class="hc-wave" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="--d:${(i % 7) * 0.11}s;--h:${[38, 64, 90, 52, 76, 44, 100][i % 7]}%"></i>`).join("")}</div>
<p class="hc-line hc-caller"><small>Caller</small>Can I see the doctor this week? It's my back.</p>
<p class="hc-line hc-ai"><small>Daisy</small>Thursday at 10:00 AM is open, and I've checked your insurance. You're covered.</p>
<ul class="hc-actions">
<li>${ic("shield-check")}<span>Insurance verified</span></li>
<li>${ic("calendar")}<span>Visit booked, Thu 10:00 AM</span></li>
<li>${ic("message")}<span>Confirmation texted</span></li>
</ul>
</div>
</div>
</div>
</section>`;

/* ---------- 2. Compliance marks: HIPAA, BAA, ONC ---------- */
const ONC = BU + "1796777205892-wp-onc-certhit_horizontal-logo.jpg";
const HIPAA_LOGO = BU + "files/hipaa-compliant-logo-yXbKy6ejqB51zWqUpypYceHk3hvgWw.svg";
const trust = `<section class="hp-comply" aria-label="Compliance">
<div class="wrap"><ul>
<li class="hp-mark hp-mark-hipaa"><span class="hp-logo-crop"><img src="${HIPAA_LOGO}" alt="HIPAA compliant" width="600" height="450" loading="lazy"></span></li>
<li class="hp-mark"><span class="hp-mark-ic">${ic("file-text")}</span><span><b>BAA</b><small>Signed with every practice</small></span></li>
<li class="hp-mark hp-mark-onc"><img src="${ONC}" alt="ONC Certified Health IT" width="807" height="190" loading="lazy"></li>
</ul></div>
</section>`;

/* ---------- 3. Client practices (text wordmarks until logo files are uploaded) ---------- */
const CLIENTS = [["Athens Heart Center", ""], ["OnPointe Care", ""], ["Family First Healthcare Pain Management", ""], ["MIM Urgent Care & Family Practice", ""], ["Airport Primary Care", ""]];
const logoItems = CLIENTS.map(([n, src]) => `<li>${src ? `<img src="${src}" alt="${esc(n)}" height="48" loading="lazy">` : `<span class="hp-wordmark">${esc(n)}</span>`}</li>`).join("");
const logos = `<section class="hp-logos" aria-label="Practices that work with us">
<div class="wrap hp-logos-in"><p>Practices that work with us</p>
<div class="hp-logo-strip"><div class="hp-logo-track"><ul>${logoItems}${logoItems}</ul><ul aria-hidden="true">${logoItems}${logoItems}</ul></div></div></div>
</section>`;

/* ---------- 4. Testimonials (managed in the dashboard) ---------- */
const proofBlock = `<div class="hp-proof"><section data-block="mof-proof"></section></div>`;

/* ---------- 6. Reviews band: stats, then reviews from ChamberofCommerce.com and our clients ---------- */
const COC = "https://www.chamberofcommerce.com/business-directory/georgia/athens/medical-billing-service/2016183946-medical-office-force";
const REVIEWS = [
  ["Martha Taylor", "May 28, 2025", 5, "coc", "I'm Dr. Taylor, a practicing cardiologist in Georgia, and working with Medical Office Force has transformed the way my clinic operates. Their team is not only professional and responsive but truly understands the unique needs of a cardiology practice. From streamlining our billing to improving chronic care and patient monitoring programs, their support has allowed me to focus more on patient care and less on administrative burden."],
  ["Michelle Ruhnke, NP", "My Health Family Practice", 0, "client", "Medical Office Force has been a valued partner in managing our practice's revenue cycle, providing consistent support with billing and claims follow-up. We appreciate their team's attention to detail and clear communication, which allow us to spend more time focused on our patients."],
  ["Charlie Jonas", "May 28, 2025", 5, "coc", "As an independent physician, partnering with Medical Office Force has been a game-changer. They've helped me streamline billing, manage patient care programs, and handle administrative tasks I used to struggle with alone. Their Panacea platform is efficient, and the team is always professional, responsive, and knowledgeable. I now have more time to focus on my patients while they take care of the backend. Highly recommended for any solo or small practice looking for real support."],
  ["Dr. Alicia Sue Peller, MD", "Pediatrician and adolescent medicine specialist", 0, "client", "Medical Office Force has done an outstanding job improving our patients' health, monitoring their medical needs, and keeping us informed. They seamlessly augment our care, and we enthusiastically endorse their services to other doctors."],
  ["Misty Ver Strat", "Nov 18, 2026", 5, "coc", "Medical Office Force is truly extraordinary when it comes to embracing innovation at the intersection of AI and healthcare. Their forward-thinking ideas and commitment to advancing technology are helping shape the future of healthcare in exciting ways. It's impressive to experience such innovation in action."],
  ["Dr. Melissa Cooley, DNP, FNP-C", "Family nurse practitioner", 0, "client", "We've really enjoyed partnering with Medical Office Force for revenue cycle management (RCM). Their team is responsive, easy to work with, and keeps us informed about our billing and claims."],
  ["Federico Ng, MD, JD, RPh", "Physician and MOF partner", 0, "client", "Having Medical Office Force on my team, I never knew that life could be so good. Their RCM services are top-notch. Glad to be part of the MOF family."],
];
const stars = (n) => `<span class="rv-stars" role="img" aria-label="${n} out of 5 stars">${"★".repeat(n)}</span>`;
const reviewCard = ([name, meta, n, src, text]) => `<li class="rv-card"><div class="rv-top"><div><b>${esc(name)}</b><small>${esc(meta)}</small></div>${n ? stars(n) : ""}</div><p>${esc(text)}</p><span class="rv-src">${src === "coc" ? `${ic("award")}ChamberofCommerce.com review` : `${ic("stethoscope")}Client testimonial`}</span></li>`;
const cards = REVIEWS.map(reviewCard).join("");
const reviews = `<section class="hp-reviews" aria-labelledby="rv-title">
<h2 id="rv-title" class="sr-only">Reviews from clinicians</h2>
<div class="hp-rv-strip">
<div class="hp-rv-track"><ul>${cards}</ul><ul aria-hidden="true">${cards}</ul></div>
<p class="hp-rv-link"><a href="${COC}" target="_blank" rel="noopener">${stars(5)}<span><b>5.0</b> from 3 reviews on ChamberofCommerce.com</span><span aria-hidden="true">→</span></a></p>
</div>
</section>`;

/* ---------- 1b. "Where does your practice hurt?" check-up ---------- */
const chips = PROBLEMS.map(
  (p, i) => `<li><a class="hp-chip" href="${p.url}" data-rx-open="${p.id}" aria-controls="rx-${p.id}"${i === 0 ? ' aria-current="true"' : ""}>${ic(p.icon)}<span>${esc(p.label)}</span></a></li>`
).join("");
const panels = PROBLEMS.map(
  (p) => `<div class="rx" id="rx-${p.id}" data-rx="${p.id}" role="region" aria-labelledby="rx-${p.id}-h" tabindex="-1" hidden>
<div class="rx-head"><span class="ic-tile">${ic(p.icon)}</span><div><small>The problem</small><h3 id="rx-${p.id}-h">${esc(p.label)}</h3></div></div>
<p class="rx-step">How we fix it</p>
<ul class="rx-fix">${p.fixes.map((f) => `<li>${ic("check")}<span>${esc(f)}</span></li>`).join("")}</ul>
<p class="rx-change">${ic("trending-up")}<span>${esc(p.changes)}</span></p>
<div class="rx-actions"><a class="btn btn-primary" href="${demoUrl(p)}" data-track="finder_demo" data-problem="${p.id}">Book a demo about this</a><a class="rx-more" href="${p.url}">${esc(p.linkText)}</a></div>
<img class="rx-art" src="/assets/img/${p.img}" alt="" width="640" height="480" loading="lazy" decoding="async">
</div>`
).join("\n");
const finder = `<section class="hp-finder hp-dark" id="find-your-fix">
<div class="wrap">
<div class="hp-head"><h2>Your schedule is full.<br><span class="hl">Your revenue still isn't predictable.</span></h2><p class="lead">Pick what's costing your practice the most. See how AI and our team fix it, and what changes for your staff.</p></div>
<div class="hp-finder-grid" data-finder data-default="${PROBLEMS[0].id}">
<ul class="hp-chips" data-rx-start>${chips}</ul>
<div class="hp-rx-box">${panels}</div>
</div>
</div>
</section>`;



/* ---------- 3. Services, as tabs (all open without JavaScript) ---------- */
const PHOTO = {
 "billing": {
  "src": "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/1796797368508-wp-people-office-analyzing-checking-finance-graphs-scaled.jpg",
  "alt": "A practice team reviewing revenue charts together on a screen",
  "w": 2560,
  "h": 1709
 },
 "phones": {
  "src": "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/1796797369368--elderly-person-calling-doctor-videoconference-attend-consultation-using-mobile-phone-telemedicine-telehea-1024x576.webp",
  "alt": "An older patient calling his doctor's office on a mobile phone",
  "w": 1024,
  "h": 576
 },
 "care": {
  "src": "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/1796797365238-wp-patient-checking-scaled.webp",
  "alt": "A nurse reviewing health readings on a tablet with an older patient",
  "w": 2560,
  "h": 1703
 },
 "staff": {
  "src": "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/1796797364305-wp-lack-of-support.jpg",
  "alt": "A team of medical staff in scrubs working together",
  "w": 1920,
  "h": 1280
 },
 "it": {
  "src": "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/1796797368395-wp-medical-banner-with-doctor-working-laptop-scaled.jpg",
  "alt": "A doctor working on a laptop with digital health records",
  "w": 2560,
  "h": 1707
 },
 "growth": {
  "src": "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/1796797365736-wp-happy-patient.jpeg",
  "alt": "A smiling patient talking with a clinician",
  "w": 1920,
  "h": 1246
 }
};
const SERVICES = [
  {
    id: "billing", tab: "Billing and revenue", icon: "dollar", img: "rcm.svg",
    alt: "Illustration: a claims list marked eligible, authorization sent and paid, next to a cash collected chart",
    title: "Get paid in full, faster",
    text: "AI checks eligibility, authorizations and patient costs before the visit, so claims go out clean and cash arrives within 30 days. Our billing team works denials and follows up with payers.",
    links: [["AI eligibility verification", "/ai-eligibility-verification"], ["Prior authorization", "/prior-authorization"], ["Patient cost estimates", "/patient-cost-estimates"], ["Patient collections", "/patient-collection-solutions-improve-healthcare-revenue-recovery/"], ["Denial management", "/denial-management"], ["Provider credentialing", "/provider-credentialing-enrollment-solutions"]],
    more: ["Explore revenue cycle management", "/revenue-cycle-management"],
    note: "4.5% to 7.5% of what we collect.",
  },
  {
    id: "phones", tab: "AI receptionist", icon: "phone", img: "receptionist.svg",
    alt: "Illustration: a phone answering a call in English and Spanish, available 24/7",
    title: "Never miss a patient call again",
    text: "An AI receptionist answers every call in under two seconds, books appointment requests, answers questions in English and Spanish, and sends your team a summary of each call.",
    links: [["High call volume", "/high-call-volume-management-for-medical-practices"], ["After-hours answering", "/after-hours-support-ai-receptionist"], ["30-day pilot program", "/30-day-bespoke-ai-receptionist-pilot-program/"]],
    more: ["Explore the AI receptionist", "/ai-voice-agent-for-healthcare"],
    note: "$250 a month plus usage. Live in 2 to 3 days.",
  },
  {
    id: "care", tab: "Care programs", icon: "heart-pulse", img: "ccm.svg",
    alt: "Illustration: a heart rate reading, a monthly care manager check-in and patients enrolled",
    title: "Care for patients between visits",
    text: "Chronic care management, remote patient and therapeutic monitoring and telehealth, run by our care managers and billed correctly under your practice.",
    links: [["Chronic care management", "/chronic-care-management"], ["Remote patient monitoring", "/remote-patient-monitoring"], ["Remote therapeutic monitoring", "/remote-therapeutic-monitoring"], ["Telehealth", "/telehealth"], ["Health devices", "/health-devices"]],
    more: ["Explore care management", "/chronic-care-management"],
  },
  {
    id: "staff", tab: "Virtual staffing", icon: "users", img: "staffing.svg",
    alt: "Illustration: remote billing, coding and scheduling team members",
    title: "Fill open seats without hiring",
    text: "Trained remote billers, coders, schedulers and assistants work in your systems on your schedule, without the recruiting, training or turnover.",
    links: [["Remote billers and coders", "/virtual-staffing-solutions"], ["Schedulers and assistants", "/virtual-staffing-solutions"]],
    more: ["Explore virtual staffing", "/virtual-staffing-solutions"],
  },
  {
    id: "it", tab: "Healthcare IT", icon: "cpu", img: "it.svg",
    alt: "Illustration: practice software, records and lab interfaces connected",
    title: "Systems that talk to each other",
    text: "Practice management software, an electronic health record, HL7 lab interfaces, data automation and secure cloud hosting from one team.",
    links: [["Practice management software", "/practice-management-software"], ["Electronic health record", "/electronic-health-record"], ["HL7 lab interfaces", "/hl7"], ["Data automation", "/data-automation"]],
    more: ["Explore healthcare IT", "/healthcare-it"],
  },
  {
    id: "growth", tab: "Marketing", icon: "megaphone", img: "marketing.svg",
    alt: "Illustration: search results, ads and a practice website bringing in new patients",
    title: "Bring in the patients you want",
    text: "Search engine optimization, pay-per-click ads, social media, content and websites built for medical practices.",
    links: [["SEO for practices", "/digital-marketing-solutions"], ["Ads and social media", "/digital-marketing-solutions"]],
    more: ["Explore digital marketing", "/digital-marketing-solutions"],
  },
];
const tabs = SERVICES.map((s, i) => `<button type="button" class="hp-tab" role="tab" id="tab-${s.id}" aria-controls="sv-${s.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${ic(s.icon)}<span>${esc(s.tab)}</span></button>`).join("");
const svPanels = SERVICES.map(
  (s) => `<div class="hp-sv" id="sv-${s.id}" role="tabpanel" aria-labelledby="tab-${s.id}">
<div class="hp-sv-text">
<h3>${ic(s.icon)}<span>${esc(s.title)}</span></h3>
<p>${esc(s.text)}</p>
<ul class="hp-sv-links">${s.links.map(([l, u]) => `<li>${ic("check")}<a href="${u}">${esc(l)}</a></li>`).join("")}</ul>
${s.note ? `<p class="hp-sv-note">${esc(s.note)}</p>` : ""}
<a class="btn btn-ghost" href="${s.more[1]}">${esc(s.more[0])}</a>
</div>
<figure class="hp-sv-media hp-sv-photo"><img src="${PHOTO[s.id].src}" alt="${esc(PHOTO[s.id].alt)}" width="${PHOTO[s.id].w}" height="${PHOTO[s.id].h}" loading="lazy" decoding="async"><img class="hp-sv-art" src="/assets/img/${s.img}" alt="" width="640" height="480" loading="lazy" decoding="async"></figure>
</div>`
).join("\n");
const services = `<section class="hp-services">
<div class="wrap">
<div class="hp-head"><h2>AI does the work.<br><span class="hl">People stand behind it.</span></h2><p class="lead">Start with one service or turn on all six. They share one team and one point of contact who knows your practice.</p></div>
<div class="hp-tabs" data-tabs><div class="hp-tablist" role="tablist" aria-label="Our services">${tabs}</div>
${svPanels}
</div>
</div>
</section>`;

/* ---------- 4. Try the AI receptionist (live phone line) ---------- */
const tryLine = `<section class="hp-live">
<div class="wrap hp-live-grid">
<div>
<h2>Don't take our word for it. Call our AI right now.</h2>
<p class="lead">Call from your cell phone. It answers exactly the way it would for your patients, and tells callers it is an AI assistant.</p>
<a class="hp-live-number" href="${CONTACT.demoHref}" data-track="demo_line">${ic("phone")}<span>${CONTACT.demoLine}</span></a>
<ul class="hp-live-facts">
<li>${ic("clock")}<span>Answers in under two seconds, 24/7</span></li>
<li>${ic("languages")}<span>Speaks English and Spanish</span></li>
<li>${ic("message")}<span>Sends your team a written summary of every call</span></li>
<li>${ic("calendar")}<span>Ready for your practice in 2 to 3 days</span></li>
</ul>
</div>
<figure class="hp-live-media"><img src="/assets/img/receptionist.svg" alt="Illustration: the AI receptionist answering a call in English and Spanish" width="640" height="480" loading="lazy" decoding="async"></figure>
</div>
</section>`;

const DR_CAL = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2nsAaD5pKUgEy1NWtXE4SFl8Q6Z7rA6yVfoymYFplzltzFVXysHcfXohQ7HH3X-23XlsJEoMQX";
const drCard = `<div class="dr-card">
<div class="dr-who"><span class="dr-avatar" aria-hidden="true">SA</span><div><b>Subodh K. Agrawal, MD, FACC</b><span>Medical Director, Medical Office Force, Athens, GA</span></div></div>
<p>Talk physician to physician. In 15 minutes on Google Meet, Dr. Agrawal reviews your billing and front-desk workflows with you and shows where revenue is leaking.</p>
<a class="btn btn-primary" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("calendar")}<span>Book 15 minutes with Dr. Agrawal</span></a>
<a class="dr-more" href="/about-us">Meet our medical leadership</a>
</div>`;
/* ---------- 5. Why practices choose us ---------- */
const WHY = [
  ["stethoscope", "Physician-led", "Founded by a practicing cardiologist who runs his own independent practices. We build for the problems we live with.", "Our medical leadership", "/about-us"],
  ["handshake", "One partner, one contact", "Billing, phones, care management, staffing, IT and marketing from one team that already knows your practice.", "See all services", "/our-services"],
  ["sparkles", "AI speed, human judgment", "AI does the checking, sorting and answering in seconds. Our staff review exceptions and handle the conversations that need a person.", "How our AI works", "/ai-technology"],
  ["eye", "Numbers you can see", "Billing is a percentage of what we collect, the AI receptionist has a published price, and you see results in real time.", "See pricing", "/pricing"],
];
const why = `<section class="hp-why">
<div class="wrap hp-why-grid">
<div class="hp-why-intro">
<h2>Built by a doctor <span class="hl">who runs his own practices</span></h2>
<p class="lead">Our founder still sees patients. Every workflow we build is tested at a real front desk before it reaches yours.</p>
${drCard}
</div>
<ul class="hp-why-list">${WHY.map(([i, t, d, l, u]) => `<li><span class="ic-tile">${ic(i)}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p><a href="${u}">${esc(l)}</a></div></li>`).join("")}</ul>
</div>
</section>`;

/* ---------- 6. Getting started (a real sequence, so it is numbered) ---------- */
const STEPS = [
  ["Free consultation", "Tell us what's slowing you down. We look at your billing, phones, staffing and patient programs."],
  ["A plan for your practice", "You get a written plan: which services, what they cost and when each one starts. We sign a BAA before touching any patient data."],
  ["Live in days, not months", "The AI receptionist is ready in 2 to 3 days. Billing, care management and staffing start on a dated schedule."],
  ["We watch and improve", "You see your numbers in real time, and we review results with you every month."],
];
const steps = `<section class="hp-steps">
<div class="wrap">
<div class="hp-head"><h2>From demo to <span class="hl">live AI in days</span></h2><p class="lead">Four steps, each with a date attached. No long IT project.</p></div>
<ol class="hp-step-list">${STEPS.map(([t, d]) => `<li><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join("")}</ol>
<p class="hp-steps-cta"><a class="btn btn-primary" href="#book">Book my free AI demo</a></p>
</div>
</section>`;

/* ---------- 7. Specialties ---------- */
const SPECS = [["heart", "Cardiology", "cardiology"], ["moon", "Sleep medicine", "sleep-medicine"], ["stethoscope", "Primary care", "primary-care"], ["bone", "Orthopedics", "orthopedics"], ["activity", "Pain management", "pain-management"], ["brain", "Behavioral health", "behavioral-health"], ["lungs", "Pulmonology", "pulmonology"], ["baby", "Pediatrics", "pediatrics"], ["pill", "Gastroenterology", "gastroenterology"]];
const specs = `<section class="hp-specs">
<div class="wrap">
<div class="hp-head"><h2>Built for <span class="hl">your specialty</span></h2><p class="lead">Payer rules, authorizations and patient programs differ by specialty. We know the differences.</p></div>
<ul class="hp-spec-list">${SPECS.map(([i, t, a]) => `<li><a href="/specialties#${a}">${ic(i)}<span>${esc(t)}</span></a></li>`).join("")}<li><a class="hp-spec-all" href="/specialties"><span>All specialties</span>${ic("arrow-right")}</a></li></ul>
</div>
</section>`;

/* ---------- 8. Testimonials, FAQ and booking (kept as they are) ---------- */

/* ---------- 9. Closing call to action ---------- */
const final = `<section class="hp-final">
<div class="wrap"><div class="hp-final-band">
<div><h2>See what AI would take off your team's plate.</h2><p>A free 30-minute demo with our physician-led team. You leave with a written plan, prices and start dates.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="#book">Book my free AI demo</a><a class="hp-final-call" href="${CONTACT.phoneHref}">${ic("phone")}<span>Or call ${CONTACT.phone}</span></a><a class="hp-final-call" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("stethoscope")}<span>Or book 15 minutes with Dr. Agrawal</span></a></div>
</div></div>
</section>`;

const html = `<div class="hp-page">\n${[hero, trust, logos, proofBlock, finder, specs, reviews, services, tryLine, why, steps, faq, book, final].join("\n")}\n</div>`;
fs.writeFileSync(path.join(root, "content", "home-v2.html"), html);
home.html = html;
home.title = "Medical Office Force | Billing, AI Receptionist & Practice Services";
home.meta_description = "Physician-led support for independent medical practices: AI medical billing, an AI receptionist that answers every call, care management, staffing, IT and marketing. Book a free demo.";
fs.writeFileSync(pagesFile, JSON.stringify(pages, null, 1) + "\n");
console.log(`home: ${html.length} characters, ${PROBLEMS.length} problems, ${SERVICES.length} services`);

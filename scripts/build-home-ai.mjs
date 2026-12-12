#!/usr/bin/env node
/**
 * The AI-first homepage draft ("Home (working copy)", /home-copy/), styled like the AI Receptionist landing page:
 * green and navy, Outfit, large readable type, people and live product scenes, little text with "more" expanders.
 *   node scripts/build-home-ai.mjs   → content/home-ai.html
 * Every fact used is already published on the site or on the AI Receptionist landing page.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const v2 = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8").split(/(?=<section)/);
const keep = (re) => v2.find((s) => re.test(s)).trim();
const faq = keep(/^<section id="faq"/);
const book = keep(/^<section id="book"/);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const B = "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/";
const IMG = {
  ruhnke: B + "testimonials/michelle-ruhnke-np-pN4Fpv43KsUWxQE2h0u2GjHUHjhAC3.jpg",
  ng: B + "testimonials/federico-ng-md-jd-rph-qOL0Ck9PDsurn7nGkRXCVkUDzL0Ztt.png",
  cooley: B + "testimonials/dr-melissa-cooley-dnp-fnp-c-0VzcPP77AiWaFlPg1RJ0GosbBq5GfI.png",
  peller: B + "testimonials/dr-alicia-sue-peller-md-ahz7RRHnUCQSazDUWsFa5gdIfxHrxP.jpg",
  phone: B + "1796797369368--elderly-person-calling-doctor-videoconference-attend-consultation-using-mobile-phone-telemedicine-telehea-1024x576.webp",
  nurse: B + "1796797365238-wp-patient-checking-scaled.webp",
  laptop: B + "1796797368395-wp-medical-banner-with-doctor-working-laptop-scaled.jpg",
  tablet: B + "1796797364762-wp-technological-challanges-scaled.jpg",
  team: B + "1796797364305-wp-lack-of-support.jpg",
  office: B + "1796797368508-wp-people-office-analyzing-checking-finance-graphs-scaled.jpg",
  onc: B + "1796777205892-wp-onc-certhit_horizontal-logo.jpg",
};
const DEMO = { text: "706-813-3552", href: "tel:+1-706-813-3552" };
const MAIN = { text: "877-581-8810", href: "tel:+1-877-581-8810" };
const DR_CAL = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2nsAaD5pKUgEy1NWtXE4SFl8Q6Z7rA6yVfoymYFplzltzFVXysHcfXohQ7HH3X-23XlsJEoMQX";

/* ---------- Hero: people + a live call ---------- */
const hero = `<section class="mx mx-hero">
<div class="wrap mx-hero-grid">
<div class="mx-hero-text">
<p class="mx-kick">Health IT for independent physician practices</p>
<h1>Your practice, powered by AI. Backed by people you can trust.</h1>
<p class="mx-lead">An AI receptionist, an AI-supported EMR, AI-supported revenue cycle management and trained virtual staff, all from one physician-led team.</p>
<ul class="mx-ticks">
<li>${ic("check")}<span>Every call answered in under two seconds, 24/7</span></li>
<li>${ic("check")}<span>ONC-certified health IT</span></li>
<li>${ic("check")}<span>HIPAA-compliant, with a BAA for every practice</span></li>
</ul>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Book a free demo</a><a class="mx-btn mx-big mx-out" href="${DEMO.href}" data-track="demo_line">${ic("phone")}<span>Hear our AI: ${DEMO.text}</span></a></div>
</div>
<div class="mx-stage" aria-label="People we work with, and an example call answered by the AI receptionist">
<figure class="mx-person mx-p1"><img src="${IMG.ruhnke}" alt="Michelle Ruhnke, NP, a nurse practitioner we work with" width="800" height="800" fetchpriority="high"></figure>
<figure class="mx-person mx-p2"><img src="${IMG.nurse}" alt="A nurse reviewing health readings on a tablet with an older patient" width="2560" height="1703" loading="lazy"></figure>
<div class="mx-scene" role="img" aria-label="Example call: a caller asks for a visit this week and the AI books Thursday at 10 AM and texts a confirmation">
<div class="mx-sc-top"><span class="mx-live"><span class="mx-dot"></span>Live call, 6:42 PM</span><small>Example call</small></div>
<p class="mx-bub mx-pt"><small>Caller</small>Hi, I need to see the doctor about my back. Anything this week?</p>
<p class="mx-bub mx-ai"><small>AI receptionist</small>I have Thursday at 10:00 AM or Friday at 2:30 PM. Which works better?</p>
<p class="mx-bub mx-pt"><small>Caller</small>Thursday at 10, please.</p>
<p class="mx-bub mx-ai"><small>AI receptionist</small>You're booked. I'll text you a confirmation now.</p>
<div class="mx-sent">${ic("message")}<span>Text sent: "Your visit is Thu at 10:00 AM. Reply C to confirm."</span></div>
</div>
<div class="mx-badge-float">${ic("shield-check")}<span>HIPAA-compliant, BAA signed</span></div>
</div>
</div>
</section>`;

/* ---------- Sticky section bar: the way back to anything ---------- */
const subnav = `<nav class="mx mx-subnav" aria-label="On this page"><div class="wrap mx-subnav-in">
<a href="#services">Services</a><a href="#at-work">See it work</a><a href="#stories">Stories</a><a href="#how">How we start</a><a href="#faq">Questions</a>
<span class="mx-subnav-cta"><a class="mx-call" href="${DEMO.href}" data-track="demo_line">${ic("phone")}<span>Call the AI</span></a><a class="mx-btn mx-sm" href="#book">Book a demo</a></span>
</div></nav>`;

/* ---------- Trust strip ---------- */
const trust = `<section class="mx mx-trust" aria-label="Why practices trust us"><div class="wrap mx-trust-in">
<div class="mx-faces"><img src="${IMG.ng}" alt="" width="48" height="48"><img src="${IMG.cooley}" alt="" width="48" height="48"><img src="${IMG.peller}" alt="" width="48" height="48"><img src="${IMG.ruhnke}" alt="" width="48" height="48"><span>Trusted by physicians and nurse practitioners at independent practices</span></div>
<ul>
<li><img class="mx-onc" src="${IMG.onc}" alt="ONC Certified Health IT" width="807" height="190" loading="lazy"></li>
<li>${ic("stethoscope")}<span>Founded by a practicing cardiologist</span></li>
<li>${ic("shield-check")}<span>HIPAA-compliant, BAA with every practice</span></li>
</ul>
</div></section>`;

/* ---------- Four services ---------- */
const SERVICES = [
  { id: "receptionist", icon: "phone", img: IMG.phone, w: 1024, h: 576, alt: "An older patient calling his doctor's office on his phone", name: "AI Receptionist", line: "Every call answered, 24/7, in English and Spanish.",
    more: ["Books visits and confirms them by text and phone call", "Wins back no-shows and asks happy patients for a Google review", "Sends your team a written summary of every call", "Plans from $250 a month, first 30 days free"],
    url: "/ai-voice-agent-for-healthcare/", cta: "Explore the AI Receptionist" },
  { id: "emr", icon: "file-text", img: IMG.laptop, w: 2560, h: 1707, alt: "A doctor charting on a laptop", name: "AI-supported EMR", line: "Chart faster, prescribe safely, and let records file themselves.",
    more: ["Template charting and a dashboard you arrange", "E-prescribing across 57,000+ FDA-approved drugs, with interaction and formulary checks", "Lab results filed to the chart automatically through HL7 interfaces", "ONC-certified, with secure patient access through a FHIR API"],
    url: "/electronic-health-record/", cta: "Explore the EMR" },
  { id: "rcm", icon: "dollar", img: IMG.office, w: 2560, h: 1709, alt: "A practice team reviewing revenue charts together", name: "AI-supported revenue cycle", line: "Clean claims, fewer denials, cash in by day 30.",
    more: ["AI checks eligibility, authorizations and patient costs before the visit", "Claims go out clean and our billing team works every denial", "You see your numbers in real time in our ARIA platform", "Priced at 4.5% to 7.5% of what we collect"],
    url: "/revenue-cycle-management/", cta: "Explore revenue cycle management" },
  { id: "staffing", icon: "users", img: IMG.team, w: 1920, h: 1280, alt: "A medical team in scrubs working together", name: "Virtual staffing", line: "Trained remote staff, without the hiring.",
    more: ["Remote billers, coders, schedulers and administrative assistants", "They work in your systems under a signed BAA", "Scale hours up in busy seasons and back when it's quiet", "Supervised by Medical Office Force for quality and coverage"],
    url: "/virtual-staffing-solutions/", cta: "Explore virtual staffing" },
];
const svcCards = SERVICES.map((s) => `<article class="mx-svc" id="svc-${s.id}">
<figure><img src="${s.img}" alt="${esc(s.alt)}" width="${s.w}" height="${s.h}" loading="lazy" decoding="async"><span class="mx-svc-ic">${ic(s.icon)}</span></figure>
<div class="mx-svc-body">
<h3>${esc(s.name)}</h3>
<p>${esc(s.line)}</p>
<details><summary>What's included</summary><ul>${s.more.map((m) => `<li>${ic("check")}<span>${esc(m)}</span></li>`).join("")}</ul></details>
<a class="mx-link" href="${s.url}">${esc(s.cta)}${ic("arrow-right")}</a>
</div>
</article>`).join("\n");
const MORE = [["cpu", "Healthcare IT and lab interfaces", "/healthcare-it/"], ["heart-pulse", "Care management and RPM", "/chronic-care-management/"], ["badge-check", "Credentialing", "/provider-credentialing-enrollment-solutions/"], ["video", "Telehealth", "/telehealth/"], ["megaphone", "Digital marketing", "/digital-marketing-solutions/"]];
const services = `<section class="mx mx-services" id="services"><div class="wrap">
<div class="mx-head"><p class="mx-kick">What we do</p><h2>Four ways we take work off your desk</h2><p class="mx-lead">Start with one. Add the rest when you're ready.</p></div>
<div class="mx-svc-grid">${svcCards}</div>
<div class="mx-more"><span>Also from Medical Office Force:</span>${MORE.map(([i, t, u]) => `<a href="${u}">${ic(i)}<span>${esc(t)}</span></a>`).join("")}</div>
</div></section>`;

/* ---------- See it work: one tab per service, each a small live scene ---------- */
const scenes = {
  receptionist: `<div class="mx-mock"><div class="mx-mock-top"><b>Call summary</b><span class="mx-sample">Sample</span></div>
<ul class="mx-feed"><li>${ic("phone")}<span><b>New patient, back pain</b> Booked Thursday 10:00 AM</span><em class="ok">Booked</em></li>
<li>${ic("message")}<span><b>Reminder text sent</b> 2 days before the visit</span><em class="ok">Confirmed</em></li>
<li>${ic("repeat")}<span><b>Missed visit, Tuesday</b> Text and call to rebook</span><em class="info">Rebooked</em></li>
<li>${ic("heart")}<span><b>After the visit</b> Google review link sent once</span><em class="ok">Sent</em></li></ul></div>`,
  emr: `<div class="mx-mock"><div class="mx-mock-top"><b>Visit note, follow-up</b><span class="mx-sample">Sample</span></div>
<ul class="mx-feed"><li>${ic("file-text")}<span><b>Template charting</b> Follow-up visit template filled</span><em class="ok">Done</em></li>
<li>${ic("pill")}<span><b>E-prescription</b> Interaction and formulary check passed</span><em class="ok">No conflicts</em></li>
<li>${ic("check")}<span><b>Diagnosis code</b> Medical-necessity check met</span><em class="ok">Ready to bill</em></li>
<li>${ic("activity")}<span><b>Lab result received</b> HL7 result filed to the chart</span><em class="info">Filed</em></li></ul></div>`,
  rcm: `<div class="mx-mock"><div class="mx-mock-top"><b>Claims today</b><span class="mx-sample">Sample</span></div>
<ul class="mx-feed"><li>${ic("shield-check")}<span><b>Eligibility verified</b> Before tomorrow's visits</span><em class="ok">Checked</em></li>
<li>${ic("clipboard-clock")}<span><b>Prior authorization</b> Approved by the payer</span><em class="ok">Approved</em></li>
<li>${ic("dollar")}<span><b>Claim paid</b> Clean on the first submission</span><em class="ok">Paid</em></li>
<li>${ic("repeat")}<span><b>Denial worked</b> Corrected and appealed</span><em class="info">Appealed</em></li></ul></div>`,
  staffing: `<div class="mx-mock"><div class="mx-mock-top"><b>Today's work, remote team</b><span class="mx-sample">Sample</span></div>
<ul class="mx-feed"><li>${ic("dollar")}<span><b>Remote biller</b> Charges entered and claims submitted</span><em class="ok">Done</em></li>
<li>${ic("calendar")}<span><b>Scheduler</b> Reminder calls and waitlist filled</span><em class="ok">Done</em></li>
<li>${ic("clipboard-clock")}<span><b>Assistant</b> Prior-auth paperwork and referrals</span><em class="info">In progress</em></li>
<li>${ic("users")}<span><b>Supervisor</b> Quality check by Medical Office Force</span><em class="ok">Passed</em></li></ul></div>`,
};
const facts = {
  receptionist: ["Answers in under 2 seconds", "English and Spanish", "Live in 2 to 3 days"],
  emr: ["57,000+ drugs checked", "ONC-certified", "Lab results filed automatically"],
  rcm: ["Cash in by day 30", "4.5% to 7.5% of collections", "Real-time numbers in ARIA"],
  staffing: ["No hiring or turnover", "Works under a BAA", "Scales with your season"],
};
const work = `<section class="mx mx-work" id="at-work"><div class="wrap">
<div class="mx-head"><p class="mx-kick">See it work</p><h2>Technology that quietly does the job</h2></div>
<div class="mx-tabs" data-tabs><div class="mx-tablist" role="tablist" aria-label="See each service at work">
${SERVICES.map((s, i) => `<button type="button" role="tab" id="wt-${s.id}" aria-controls="wp-${s.id}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${ic(s.icon)}<span>${esc(s.name)}</span></button>`).join("")}
</div>
${SERVICES.map((s) => `<div class="mx-wpanel" id="wp-${s.id}" role="tabpanel" aria-labelledby="wt-${s.id}">
${scenes[s.id]}
<div class="mx-facts">${facts[s.id].map((f) => `<div>${ic("zap")}<b>${esc(f)}</b></div>`).join("")}<a class="mx-btn" href="${s.url}">${esc(s.cta)}</a></div>
</div>`).join("\n")}
</div>
</div></section>`;

/* ---------- Stories: the four real testimonials ---------- */
const STORIES = [
  [IMG.ruhnke, "Michelle Ruhnke, NP", "My Health Family Practice", "Their attention to detail and clear communication allow us to spend more time focused on our patients.", "Medical Office Force has been a valued partner in managing our practice’s revenue cycle, providing consistent support with billing and claims follow-up. We appreciate their team’s attention to detail and clear communication, which allow us to spend more time focused on our patients."],
  [IMG.peller, "Dr. Alicia Sue Peller, MD", "Pediatrician and adolescent medicine specialist", "They seamlessly augment our care, and we enthusiastically endorse their services to other doctors.", "Medical Office Force has done an outstanding job improving our patients' health, monitoring their medical needs, and keeping us informed. They seamlessly augment our care, and we enthusiastically endorse their services to other doctors."],
  [IMG.cooley, "Dr. Melissa Cooley, DNP, FNP-C", "Doctor of Nursing Practice, family nurse practitioner", "Their team is responsive, easy to work with, and keeps us informed.", "We’ve really enjoyed partnering with Medical Office Force for revenue cycle management (RCM). Their team is responsive, easy to work with, and keeps us informed about our billing and claims."],
  [IMG.ng, "Federico Ng, MD, JD, RPh", "Physician and MOF partner", "Their RCM services are top-notch.", "Having Medical Office Force on my team, I never knew that life could be so good. Their RCM services are top-notch. Glad to be part of the MOF family."],
];
const stories = `<section class="mx mx-stories" id="stories"><div class="wrap">
<div class="mx-head"><p class="mx-kick">Stories from practices</p><h2>Clinicians who trust us with their practice</h2></div>
<div class="mx-story-grid">${STORIES.map(([img, n, r, short, full]) => `<figure class="mx-story">
<img src="${img}" alt="${esc(n)}" width="96" height="96" loading="lazy">
<blockquote>“${esc(short)}”</blockquote>
<figcaption><b>${esc(n)}</b><span>${esc(r)}</span></figcaption>
<details><summary>Read the full quote</summary><p>“${esc(full)}”</p></details>
</figure>`).join("")}</div>
</div></section>`;

/* ---------- How we start ---------- */
const STEPS = [
  ["Today", "Book a demo", "Pick a time. A specialist confirms within one business day."],
  ["Within days", "Plan and setup", "A written plan with prices and dates. We sign a BAA before touching patient data."],
  ["Go-live", "Switch it on", "The AI receptionist is ready in 2 to 3 days. Other services start on a dated schedule."],
  ["Every month", "Review together", "You see your numbers in real time, and we review results with you."],
];
const how = `<section class="mx mx-how" id="how"><div class="wrap">
<div class="mx-head"><p class="mx-kick">How we start</p><h2>From first call to running smoothly</h2></div>
<ol class="mx-journey">${STEPS.map(([w, t, d]) => `<li><span>${esc(w)}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol>
<div class="mx-dr">
<span class="mx-dr-av" aria-hidden="true">SA</span>
<div><b>Prefer to talk doctor to doctor?</b><p>Book 15 minutes on Google Meet with Subodh K. Agrawal, MD, FACC, our medical director.</p></div>
<a class="mx-btn mx-out" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("calendar")}<span>Book 15 minutes</span></a>
</div>
</div></section>`;

/* ---------- Closing ---------- */
const final = `<section class="mx mx-final"><div class="wrap">
<h2>Hear it for yourself</h2>
<p class="mx-lead">Call our AI receptionist now. Ask a question or book a pretend visit.</p>
<p><a class="mx-final-num" href="${DEMO.href}" data-track="demo_line">${DEMO.text}</a></p>
<div class="mx-row mx-center"><a class="mx-btn mx-big mx-white" href="#book">Book a free demo</a><a class="mx-btn mx-big mx-ghostw" href="${MAIN.href}">${ic("phone")}<span>Call us: ${MAIN.text}</span></a></div>
</div></section>`;

const html = [hero, subnav, trust, services, work, stories, how, faq, book, final].join("\n");
fs.writeFileSync(path.join(root, "content", "home-ai.html"), html);
console.log(`home-ai: ${html.length} characters`);

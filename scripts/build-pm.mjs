// Builds content/pm-v2.html: the Full Practice Management page, rebuilt from Dr. Agrawal's reference page
// (drsubodhagrawal/landing-page, practice-management/index.html) in the site theme.
// New page: /practice-management/ (there was no full-service page before; /practice-management-software/ is the software page).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const v2 = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8").split(/(?=<section)/);
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error("booking form changed, missing: " + a.slice(0, 60)); return s.replace(a, b); };
let book = v2.find((s) => /^<section id="book"/.test(s)).trim().replace(/<\/div>\s*$/, "");
book = swap(book, /<span class="eyebrow">[^<]*<\/span><h2>[\s\S]*?<\/p>/.exec(book.slice(0, 2000))?.[0] || "@@",
  '<span class="eyebrow">Free practice review</span><h2>Find out how much money <span class="hl">your practice is missing</span></h2><p class="lead">Tell us about your practice and pick a time. We review your billing, old AR, phones and online presence, then show you a written 90-day plan and your fee.</p>');
book = swap(book, '<option value="multiple">', '<option value="practice-management" selected>Full practice management</option><option value="multiple">');
book = swap(book, '<label for="h-plan">Billing package you\'re curious about (medical billing only)</label>', '<label for="h-plan">Plan you\'re interested in</label>');
book = swap(book, '<option value="basic">Basic, 2.5% of collections</option>', '<option value="pm">Full practice management, from $2,000 a month</option>');
book = swap(book, '<option value="enhanced">Enhanced, 4% of collections</option>', "");
book = swap(book, '<option value="comprehensive">Comprehensive, 6% of collections</option>', "");
book = swap(book, /<h3>[^<]*<\/h3><ul class="checklist">[\s\S]*?<\/ul>/.exec(book)?.[0] || "@@",
  "<h3>What happens next</h3><ul class=\"checklist\"><li>Today: you fill in this short form, about 2 minutes</li><li>Within 1 business day: we call to set up a 30-minute review</li><li>Within 5 business days: your written 90-day plan and fee</li><li>Day 1 to 7 after signing: billing starts</li></ul>");
if (book.split("<section").length !== 2) throw new Error("booking section not isolated");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const MAIN = { text: "877-581-8810", href: "tel:+1-877-581-8810" };
const DEMO = { text: "706-813-3552", href: "tel:+1-706-813-3552" };
const DR_CAL = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2nsAaD5pKUgEy1NWtXE4SFl8Q6Z7rA6yVfoymYFplzltzFVXysHcfXohQ7HH3X-23XlsJEoMQX";
const head = (kick, h2, lead) => `<div class="mx-head"><p class="mx-kick">${kick}</p><h2>${h2}</h2>${lead ? `<p class="mx-lead">${lead}</p>` : ""}</div>`;
const li = (t) => `<li>${ic("check")}<span>${esc(t)}</span></li>`;
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");

// Same settings as the reference page's CONFIG block.
const CONFIG = {
  minFee: 2000, pct: 10, share: 50,
  ecw: { perProvider: 599, rcmPct: 2.9 }, amd: { perProvider: 429, rcmPct: 4 },
  included: ["Billing: every claim sent, payments posted, denials appealed", "Old unpaid claims (AR) worked from day one", "AI-assisted MOF EMR with AI agents, for all your providers", "Up to 7 years of records moved from your old EMR (3-year agreement)", "AI receptionist: calls answered 24 hours a day", "Appointment confirmations, waitlist and no-show follow-up", "Online new-patient booking from your website and Google", "New website, built, hosted and managed", "Google Business Profile managed, review requests by text", "Monthly social posts and a monthly results report", "Staff training for the new EMR", "HIPAA Business Associate Agreement"],
  phases: [
    { id: "sign", name: "Sign", days: "Day 0", from: 0, to: 2, title: "Day 0: you sign, we start the same day", items: ["We sign the agreement and the HIPAA Business Associate Agreement", "Kick-off call: we meet your team and agree on last year's monthly collections", "We request access to your current EMR, clearinghouse and payer portals"], you: "Your part: about 1 hour for the kick-off call, and logins for your current systems." },
    { id: "billing", name: "Billing starts", days: "Days 1 to 7", from: 1, to: 7, title: "Days 1 to 7: billing starts in your current system", items: ["We check that every provider is credentialed with your payers", "We connect to your clearinghouse and load your fee schedule", "Our billers send claims for new visits within 7 days of signing", "Payments are posted and checked every day from now on"], you: "Your part: keep seeing patients. We bill from your current EMR until the new one is live." },
    { id: "ar", name: "Old AR clean-up", days: "Days 1 to 90", from: 1, to: 90, title: "Days 1 to 90: we work your old unpaid claims", items: ["Every open claim sorted by age and insurance company", "Fixable claims corrected and sent again", "Denials appealed, insurance companies called", "Weekly report of money recovered"], you: "Your part: answer a few chart questions when a payer asks for records." },
    { id: "front", name: "Phones and booking", days: "Days 7 to 30", from: 7, to: 30, title: "Days 7 to 30: AI receptionist and online booking go live", items: ["AI receptionist trained on your hours, providers, visit types and insurance", "Calls answered 24 hours a day, urgent calls sent to your staff", "Appointment confirmations, waitlist and no-show follow-up switched on", "Online new-patient booking added to your website and Google"], you: "Your part: a 30-minute call to tell us how you like visits booked." },
    { id: "web", name: "Website and Google", days: "Days 10 to 40", from: 10, to: 40, title: "Days 10 to 40: new website and Google profile", items: ["New mobile-friendly website, written for patients", "Google Business Profile updated: hours, photos, services", "Review requests by text after visits", "Monthly posts and a monthly report from here on"], you: "Your part: approve the website before it goes live, and send a few photos if you have them." },
    { id: "emr", name: "New EMR", days: "Days 15 to 75", from: 15, to: 75, title: "Days 15 to 75: switch to the AI-assisted MOF EMR", items: ["We request a full data export from your old EMR company", "Up to 7 years of records imported: notes, problems, medicines, allergies, labs and documents", "Your staff spot-check charts before go-live", "Training for each person, then go-live with our team on site or on video", "Billing moves to the new EMR with no gap in claims"], you: "Your part: about 2 hours of training per person, and spot-checking charts." },
    { id: "review", name: "90-day review", days: "Days 75 to 90", from: 75, to: 90, title: "Days 75 to 90: results review and next 90 days", items: ["Side-by-side report: collections, AR, no-shows, new patients, before and after", "Fine-tuning of templates, scheduling rules and AI receptionist", "Plan for the next 90 days, with goals in writing"], you: "Your part: a 1-hour review meeting." },
  ],
  appts: [
    { t: "8:30 AM", n: "Maria L.", v: "Follow-up", r: "ok" },
    { t: "9:00 AM", n: "James K.", v: "New patient", r: "ok" },
    { t: "9:30 AM", n: "Robert T.", v: "Diabetes check", r: "move", to: "Thursday 10:00 AM" },
    { t: "10:00 AM", n: "Linda P.", v: "Yearly physical", r: "ok" },
    { t: "10:30 AM", n: "Ahmed S.", v: "Follow-up", r: "move", to: "Monday 2:30 PM", fill: "Grace W. from waitlist" },
    { t: "11:00 AM", n: "Susan B.", v: "Blood pressure check", r: "ok" },
  ],
};

/* ---------- Hero ---------- */
const BOARD = [["Old AR collected", "$61,400", "from 180+ day claims"], ["New claims sent", "1,284", "first one on day 5"], ["Calls answered", "2,310", "none sent to voicemail"], ["No-show rate", "6%", "was 15%"]];
const MILE = [["done", "Billing live on day 5"], ["done", "AI receptionist and online booking live"], ["done", "New website and Google profile live"], ["now", "New EMR: 7 years of records imported, go-live day 60"]];
const hero = `<section class="mx mx-hero hp-hero2 rf-hero">
<div class="wrap mx-hero-grid">
<div class="mx-hero-text">
<p class="mx-kick">Full-service practice management for independent practices</p>
<h1>Your whole back office, handled. <span class="hl rc-h1-2">Billing starts in 7 days.</span></h1>
<p class="mx-lead">One partner for billing, old unpaid claims, a new AI-assisted EMR, phones, scheduling, your website and Google. You see patients. We run the rest.</p>
<ul class="mx-ticks">
<li>${ic("check")}<span>Billing starts within 7 days of signing. Old unpaid claims worked from day one.</span></li>
<li>${ic("check")}<span>Move to the AI-assisted MOF EMR, with up to 7 years of records brought over.</span></li>
<li>${ic("check")}<span>AI receptionist, online booking, new website and Google profile included.</span></li>
</ul>
<p class="pm-from"><b>From $2,000 a month.</b> One fee covers everything above.</p>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Get my free practice review</a><a class="mx-btn mx-big mx-out" href="#plan90">See the 90-day plan</a></div>
<div class="mx-callbox"><span class="mx-callbox-ic rf-ring">${ic("phone")}</span><div><p>Talk to a person at Medical Office Force:</p><a href="${MAIN.href}">${MAIN.text}</a></div></div>
</div>
<div class="rf-scene rs-snap pm-board" data-livecall role="img" aria-label="Sample 90-day progress board with demo numbers for Sunrise Family Practice on day 45 of 90: $61,400 of old AR collected, 1,284 new claims sent, 2,310 calls answered and the no-show rate down from 15% to 6%.">
<div class="rf-top"><b class="rs-title">Your first 90 days</b><small>Sample, demo numbers</small></div>
<div class="gw-prac" data-step="1"><span class="gw-av" aria-hidden="true">SP</span><div><b>Sunrise Family Practice</b><small>Day 45 of 90</small><span class="pm-prog"><i style="width:50%"></i></span></div></div>
<div class="rs-grid">${BOARD.map(([l, v, g], i) => `<div class="rs-stat rs-ok" data-step="${i + 2}"><span>${esc(l)}</span><strong>${esc(v)}</strong><small>${esc(g)}</small></div>`).join("")}</div>
<ul class="pm-miles" data-step="6">${MILE.map(([k, t]) => `<li class="pm-${k}">${ic(k === "done" ? "check" : "clock")}<span>${esc(t)}</span></li>`).join("")}</ul>
</div>
</div>
</section>`;

const subnav = `<nav class="mx mx-subnav" aria-label="On this page"><div class="wrap mx-subnav-in">
<a href="#plan90">90-day plan</a><a href="#included">What you get</a><a href="#noshow">No-show demo</a><a href="#calc">Fee calculator</a><a href="#compare">Compare</a><a href="#pricing">Pricing</a><a href="#faq-pm">FAQ</a>
<span class="mx-subnav-cta"><a class="mx-call" href="${MAIN.href}">${ic("phone")}<span>${MAIN.text}</span></a><a class="mx-btn mx-sm" href="#book">Free review</a></span>
</div></nav>`;

const PAIN = [["Old claims never get paid", "Denied and aging claims pile up. After 90 days, many are never collected."], ["An EMR that slows you down", "Hours of charting after clinic, clicks for everything, and support that takes days to answer."], ["Missed calls and no-shows", "Busy phones send patients to voicemail. Empty slots cost money every day."], ["Hard to find online", "An old website and an unmanaged Google profile send new patients to the practice down the road."]];
const why = `<section class="mx mx-band" id="why"><div class="wrap">
${head("Sound familiar?", 'Too many vendors. <span class="hl">Too much money left on the table.</span>', "Most small practices pay one company for the EMR, another for billing, another for the website and phones, and still do much of the work themselves.")}
<div class="mx-pain rf-pain rc-leaks">${PAIN.map(([t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- 90-day plan (site.js [data-plan90]) ---------- */
const plan = `<section class="mx mx-sec" id="plan90"><div class="wrap">
${head("What we deliver in the first 90 days", 'A clear plan, with dates, <span class="hl">from the day you sign</span>', "Tap a step to see exactly what happens and what we need from you.")}
<div class="pm-plan" data-plan90>
<div class="pm-gantt" role="tablist" aria-label="The first 90 days">
${CONFIG.phases.map((p, i) => { const l = (p.from / 90) * 100, w = Math.max(((p.to - p.from) / 90) * 100, 6); return `<button type="button" class="pm-row" role="tab" id="pmt-${p.id}" aria-controls="pmp-${p.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-ph="${p.id}"><b>${esc(p.name)}</b><span class="pm-lane"><i style="left:${Math.min(l, 94).toFixed(2)}%;width:${w.toFixed(2)}%"></i></span><small>${esc(p.days)}</small></button>`; }).join("\n")}
<div class="pm-scale" aria-hidden="true"><span></span><span>Day 0</span><span>Day 30</span><span>Day 60</span><span>Day 90</span></div>
</div>
${CONFIG.phases.map((p, i) => `<div class="pm-panel" role="tabpanel" id="pmp-${p.id}" aria-labelledby="pmt-${p.id}" data-ph-panel="${p.id}"${i ? " hidden" : ""}><p class="pm-days">${esc(p.days)}</p><h3>${esc(p.title)}</h3><ul>${p.items.map(li).join("")}</ul><p class="pm-you">${ic("users")}<span>${esc(p.you)}</span></p></div>`).join("\n")}
</div>
</div></section>`;

/* ---------- What you get ---------- */
const INCL = [["wallet", "Billing and old AR", "Our certified billers send every claim, post payments, fight denials and work your old unpaid claims.", "Starts in 7 days"], ["cpu", "AI-assisted MOF EMR", "A modern cloud EMR with AI agents that draft notes, check insurance and prepare claims. Your clinicians review and sign.", "Go-live in about 60 days"], ["file-text", "Old records moved over", "Up to 7 years of patient charts, notes, labs, medicines and allergies brought over from your old EMR. Requires a 3-year agreement.", "Checked before go-live"], ["phone", "AI receptionist", "Answers every call 24 hours a day, books visits, confirms appointments and calls the waitlist when someone cancels.", "Live in about 2 weeks"], ["calendar", "New-patient booking", "Patients book online from your website and Google, day or night. Reminders by text cut no-shows.", "Live in about 3 weeks"], ["globe", "Website, Google and marketing", "A new mobile-friendly website, your Google Business Profile managed, review requests and monthly posts.", "Live in about 4 weeks"]];
const included = `<section class="mx mx-band" id="included"><div class="wrap">
${head("Everything in one monthly fee", 'What <span class="hl">you get</span>', "Six services that usually come from five or six different companies.")}
<div class="mx-feat pm-incl">${INCL.map(([i, t, d, when]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p><span class="pm-when">${ic("clock")}${esc(when)}</span></div>`).join("")}</div>
</div></section>`;

/* ---------- AI agents ---------- */
const AGENTS = [["shield-check", "Insurance check", "Checks every patient's coverage before the visit and flags problems."], ["file-text", "Note drafting", "Drafts the visit note from the conversation for your clinician to review and sign."], ["search", "Claim check", "Looks for missing codes and common errors before a claim is sent."], ["repeat", "Denial follow-up", "Sorts denials and drafts appeals for our billers to send."], ["message", "Reminders and recalls", "Texts and calls patients about visits, refills due and yearly checkups."]];
const agents = `<section class="mx mx-sec" id="agents"><div class="wrap">
${head("AI that does the busy work", 'AI agents work in the background, <span class="hl">all day</span>', "The AI handles routine office tasks on its own. People stay in charge of every medical decision and every final claim.")}
<div class="rc-ai pm-ai">
<ul class="pm-agents">${AGENTS.map(([i, t, d]) => `<li>${ic(i)}<div><b>${esc(t)}</b><span>${esc(d)}</span></div></li>`).join("")}</ul>
<div class="pm-people"><h3>People stay in charge</h3><ul>${["Your clinicians make every medical decision.", "The AI never gives medical advice to patients.", "Our billers review claims and appeals before they go out.", "Urgent calls go straight to your staff or to 911 instructions.", "We sign a HIPAA Business Associate Agreement before we touch any patient data."].map(li).join("")}</ul></div>
</div>
</div></section>`;

/* ---------- No-show demo (site.js [data-noshow]) ---------- */
const noshow = `<section class="mx mx-band" id="noshow"><div class="wrap gw-demo-grid pm-ns-grid">
<div>
${head("Try it: no-show demo", 'Watch the AI receptionist <span class="hl">protect tomorrow\'s schedule</span>', "This is a demo with made-up patients. Press the green button to see what the AI receptionist does the day before clinic.")}
<ul class="gw-list">${["Confirms every appointment by text or call", "Moves patients who cannot come to a new time", "Fills open slots from your waitlist"].map(li).join("")}</ul>
</div>
<div class="pm-ns" data-noshow>
<div class="pm-ns-top"><b>Tomorrow, Dr. Patel</b><small>Demo patients</small></div>
<div class="pm-ns-count" aria-live="polite"><div><strong data-ns="ok">0</strong><span>Confirmed</span></div><div><strong data-ns="move">0</strong><span>Rescheduled</span></div><div><strong data-ns="fill">0</strong><span>Slots filled</span></div></div>
<ol class="pm-ns-list">${CONFIG.appts.map((a, i) => `<li data-appt="${i}" data-r="${a.r}"${a.to ? ` data-to="${esc(a.to)}"` : ""}${a.fill ? ` data-fill="${esc(a.fill)}"` : ""}><time>${a.t}</time><div><b>${esc(a.n)}</b><span>${esc(a.v)}</span></div><em>Not confirmed yet</em></li>`).join("")}</ol>
<div class="pm-ns-btns"><button type="button" class="mx-btn rc-try" data-ns-run>${ic("phone")}<span>Run reminder calls</span></button><button type="button" class="mx-btn mx-out" data-ns-reset>Start over</button></div>
</div>
</div></section>`;

/* ---------- Fee calculator (site.js [data-pmcalc]); starting results worked out here too ---------- */
const CF = [["prov", "Number of providers (doctors, NPs, PAs)", 1, 15, 1, 2, ""], ["last", "Monthly collections now ($)", 10000, 300000, 5000, 60000, "Money actually received each month, on average, last year."], ["grow", "Expected growth with us (%)", 0, 50, 1, 15, "From old AR, fewer denials, fewer no-shows and new patients."]];
const F0 = (() => {
  const v = Object.fromEntries(CF.map((r) => [r[0], r[5]])), now = v.last * (1 + v.grow / 100), inc = Math.max(0, now - v.last);
  const A = CONFIG.minFee, B = (now * CONFIG.pct) / 100, C = (inc * CONFIG.share) / 100, fee = Math.max(A, B, C);
  const which = fee === C && C > Math.max(A, B) ? "C" : fee === B && B > A ? "B" : "A";
  const ecw = v.prov * CONFIG.ecw.perProvider + (now * CONFIG.ecw.rcmPct) / 100, amd = v.prov * CONFIG.amd.perProvider + (now * CONFIG.amd.rcmPct) / 100, top = Math.max(fee, ecw, amd, 1);
  return { now, A, B, C, fee, which, ecw, amd, w: (n) => ((n / top) * 100).toFixed(2) + "%" };
})();
const WHY = { A: "The monthly minimum is the highest of the three.", B: `${CONFIG.pct}% of your collections is the highest of the three.`, C: `${CONFIG.share}% of your increase is the highest of the three.` };
const calc = `<section class="mx mx-sec" id="calc"><div class="wrap">
${head("Fee calculator", 'See your monthly fee <span class="hl">in 10 seconds</span>', "Move the sliders or type your numbers. Your fee is the highest of the three amounts below.")}
<div class="mx-roi rc-calc" data-pmcalc data-min="${CONFIG.minFee}" data-pct="${CONFIG.pct}" data-share="${CONFIG.share}" data-ecw="${CONFIG.ecw.perProvider},${CONFIG.ecw.rcmPct}" data-amd="${CONFIG.amd.perProvider},${CONFIG.amd.rcmPct}">
<div class="mx-roi-in">
${CF.map(([k, l, mn, mx, st, v, h]) => `<div class="mx-field"><label for="pm-${k}">${esc(l)}</label><div class="mx-rng"><input type="range" id="pm-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input type="number" data-n="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}" aria-label="${esc(l)}"></div>${h ? `<small>${esc(h)}</small>` : ""}</div>`).join("\n")}
</div>
<div class="mx-roi-out" aria-live="polite">
<div class="pm-three">
<div data-fp="A"${F0.which === "A" ? ' class="is-best"' : ""}><span>Monthly minimum</span><strong data-out="A">${usd(F0.A)}</strong></div>
<div data-fp="B"${F0.which === "B" ? ' class="is-best"' : ""}><span>${CONFIG.pct}% of collections</span><strong data-out="B">${usd(F0.B)}</strong></div>
<div data-fp="C"${F0.which === "C" ? ' class="is-best"' : ""}><span>${CONFIG.share}% of the increase</span><strong data-out="C">${usd(F0.C)}</strong></div>
</div>
<div class="pm-fee"><span>Your monthly fee</span><strong data-out="fee" data-v="${F0.fee}">${usd(F0.fee)}</strong><small data-out="why">${WHY[F0.which]}</small></div>
<div class="mx-bars va-bars">
<div class="va-us"><span>Medical Office Force, everything</span><i><b data-bar="fee" style="width:${F0.w(F0.fee)}"></b></i><em data-out="v1">${usd(F0.fee)}</em></div>
<div><span>eClinicalWorks software + billing only</span><i><b data-bar="ecw" style="width:${F0.w(F0.ecw)}"></b></i><em data-out="v2">${usd(F0.ecw)}</em></div>
<div><span>AdvancedMD lowest, software + billing only</span><i><b data-bar="amd" style="width:${F0.w(F0.amd)}"></b></i><em data-out="v3">${usd(F0.amd)}</em></div>
</div>
<p class="mx-note" data-out="note">With ${usd(F0.now)} a month in collections, you keep <b>${usd(F0.now - F0.fee)}</b> a month after our fee. The software prices above do not include an AI receptionist, website, Google profile or old AR clean-up.</p>
<details><summary>Show the math</summary><table data-out="math"></table></details>
<a class="mx-btn" href="#book">Get my free practice review</a>
</div>
</div>
</div></section>`;

/* ---------- Compare ---------- */
const CMP = [
  ["Published price", "From $2,000 a month, everything on this page included", "EHR $499, or EHR with practice management $599, per provider a month. Billing service (RCM) 2.9% of collections.", "No rate published. A share of your collections, by quote.", "Software $429 to $1,070 per provider a month. Billing service (RCM) 4% to 8% of collections."],
  ["Billing team does the work", "Yes, included", "Yes, with RCM service", "Yes, billing work is part of its service", "Yes, with RCM service"],
  ["Billing start time", "Within 7 days of signing", "Not published", "Not published", "About 6 to 8 weeks for RCM, about 90 days for software"],
  ["Old unpaid claims (AR)", "Worked from day one, included", "Not listed on pricing page", "Not listed on pricing page", "Not listed on pricing page"],
  ["Old EMR records moved", "Up to 7 years, included with a 3-year agreement", "Not listed on pricing page", "Not published", "Billing data $800 to $2,000. Clinical records by custom quote."],
  ["AI receptionist for phones", "Yes, included", "healow Genie AI contact center, sold separately", "Not listed on pricing page", "Not listed on pricing page. AI note tools $100 per provider a month."],
  ["New website and Google profile", "Yes, built and managed", "Not listed on pricing page", "Not listed on pricing page", "Not listed on pricing page"],
  ["Setup fees", "$0", "No start-up cost for 1 to 9 providers. Extra fees per patient statement and per message.", "“Minimal upfront costs”", "Free to $6,000, depending on practice"],
  ["Leaving", "3-year minimum if we move your old charts. Otherwise 30 days' written notice. Your data returned.", "Not stated on pricing page", "Says no long-term contracts", "Not stated on pricing page"],
];
const compare = `<section class="mx mx-band" id="compare"><div class="wrap">
${head("Compare before you choose", 'How we compare with <span class="hl">eClinicalWorks, athenahealth and AdvancedMD</span>', "They make good software. But software alone does not send your claims, answer your phones or build your website. Here is what each one publishes.")}
<div class="gw-tbl-wrap" tabindex="0" role="region" aria-label="Comparison table, scrolls sideways on small screens">
<table class="gw-tbl pm-tbl"><thead><tr><th scope="col">What matters</th><th scope="col" class="gw-us">Medical Office Force</th><th scope="col">eClinicalWorks</th><th scope="col">athenahealth</th><th scope="col">AdvancedMD</th></tr></thead>
<tbody>${CMP.map(([k, us, ...o]) => `<tr><th scope="row">${esc(k)}</th><td class="gw-us">${ic("check")}<span>${esc(us)}</span></td>${o.map((t) => `<td>${esc(t)}</td>`).join("")}</tr>`).join("")}</tbody></table>
</div>
<p class="gw-src">Based on each company's public web pages, checked December 2026. Prices change, so ask each company for a written quote. Sources: <a href="https://www.eclinicalworks.com/products-services/pricing/" target="_blank" rel="noopener nofollow">eClinicalWorks pricing</a>, <a href="https://www.athenahealth.com/landing/pricing" target="_blank" rel="noopener nofollow">athenahealth pricing</a>, <a href="https://www.advancedmd.com/prices" target="_blank" rel="noopener nofollow">AdvancedMD prices</a>. eClinicalWorks, healow, athenahealth and AdvancedMD are trademarks of their owners. We are not connected with them.</p>
</div></section>`;

/* ---------- Pricing ---------- */
const pricing = `<section class="mx mx-sec" id="pricing"><div class="wrap">
${head("Simple pricing", 'One simple <span class="hl">monthly fee</span>', "Each month your fee is whichever is highest of these three. Every service on this page is included, and there is never a setup fee.")}
<div class="pm-tiers">
<div><strong>$2,000</strong><b>a month minimum</b><p>The least you pay in any month.</p></div>
<div><strong>10%</strong><b>of collections</b><p>Of the money your practice receives that month.</p></div>
<div><strong>50%</strong><b>of the increase</b><p>Of the money above what you collected in the same month last year.</p></div>
</div>
<div class="pm-incl-card">
<h3>Included in your monthly fee</h3>
<ul>${CONFIG.included.map(li).join("")}</ul>
<div class="mx-row"><a class="mx-btn mx-big rc-try" href="#book">Get my free practice review</a><a class="mx-btn mx-big mx-out" href="#calc">Work out my fee</a></div>
</div>
<div class="mx-pfoot"><div><b>No setup fee</b>No charge for the EMR switch, records import, website or AI receptionist setup.</div><div><b>Billing in 7 days</b>Claims go out within 7 days of signing, if your providers are already credentialed.</div><div><b>Agreement length</b>3-year minimum if we move your old charts. Without a chart move, or after 3 years, 30 days' written notice.</div><div><b>Your data is yours</b>Patient records and billing data returned to you in a standard format if you leave.</div></div>
</div></section>`;

/* ---------- FAQ ---------- */
const FAQ = [
  ["How can billing start within 7 days?", "We start billing in your current system while your new EMR is being set up. We connect to your clearinghouse, load your fee schedule and send claims within 7 days of signing. Your providers must already be credentialed with your insurance payers. If they are not, we tell you on day one and start credentialing."],
  ["What happens to my old unpaid claims (AR)?", "We sort every open claim by age and payer, fix and resubmit what can be fixed, appeal denials and follow up with payers. This is included in your monthly fee. Claims past a payer's filing deadline may not be collectable, and we tell you which ones."],
  ["How do you move my records from my old EMR?", "We request a full data export from your old EMR company and import up to 7 years of records: patient details, visit notes, problems, medicines, allergies, labs and documents. Your staff spot-check charts before go-live. Moving old charts requires a 3-year minimum agreement. Some EMR companies charge their own fee to release your data or take several weeks to do it. We handle the requests for you."],
  ["What does the AI in the EMR actually do?", "AI agents check insurance, draft visit notes, check claims for errors, sort denials and send reminders. Your clinicians review and sign every note and make every medical decision. Our billers review claims and appeals."],
  ["Will the AI receptionist give medical advice?", "No. It answers questions about your office, books and confirms visits, and takes messages. Urgent calls are sent to your staff, and callers with an emergency are told to call 911."],
  ["How is my monthly fee worked out?", "Each month we work out three amounts: the $2,000 minimum, 10% of what your practice collected that month, and 50% of the increase over the same month last year. Your fee is the highest of the three. Example: you collected $40,000 last March and $60,000 this March. 10% of $60,000 is $6,000. 50% of the $20,000 increase is $10,000. Your fee for March is $10,000, and you keep the other $50,000."],
  ["How is “last year” measured?", "We agree in writing on your collections for each month of the previous year, from your bank deposits or billing reports, before we start. Each month we compare with the same month last year."],
  ["Is my data safe?", "We sign a HIPAA Business Associate Agreement before we touch any patient data. Your records belong to you. If you leave, we return them in a standard format."],
  ["How long is the agreement?", "If we move your old charts into the new EMR, the agreement has a 3-year minimum term, because the chart move is a large one-time job we do at no extra charge. If you do not need a chart move, or once the 3 years are up, either side can end the agreement with 30 days' written notice. We help move your records and billing to your next company."],
];
const faq = `<section class="mx mx-band" id="faq-pm"><div class="wrap mx-faq-wrap">
${head("Questions", 'Frequently asked <span class="hl">questions</span>')}
<div class="mx-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
</div></section>`;

const final = `<section class="hp-final">
<div class="wrap"><div class="hp-final-band">
<div><h2>You see patients. We run the rest.</h2><p>Your free practice review shows how much money your practice is missing, with a written 90-day plan and your fee.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="#book">Get my free practice review</a><a class="hp-final-call" href="${MAIN.href}">${ic("phone")}<span>Or call ${MAIN.text}</span></a><a class="hp-final-call" href="${DEMO.href}" data-track="demo_line">${ic("mic")}<span>Or hear our AI receptionist: ${DEMO.text}</span></a><a class="hp-final-call" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("stethoscope")}<span>Or book 15 minutes with Dr. Agrawal</span></a></div>
</div>
<p class="hp-final-legal">Numbers in the sample progress board, no-show demo and fee calculator are examples only. Collections, AR recovery and no-show rates depend on your payers, patients and records, and no specific result is guaranteed. Billing within 7 days requires providers already credentialed with payers. Chart migration from an old EMR requires a 3-year minimum agreement. Competitor details come from their public pages in December 2026.</p>
</div>
</section>`;

const html = `<div class="hp-page hp-ai hp-rcm hp-growth hp-va hp-pm">\n${[hero, subnav, why, plan, included, agents, noshow, calc, compare, pricing, faq, book, final].join("\n")}\n</div>`;
fs.writeFileSync(path.join(root, "content", "pm-v2.html"), html);
console.log(`pm-v2: ${html.length} characters`);

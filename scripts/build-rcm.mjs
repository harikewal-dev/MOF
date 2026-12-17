// Builds content/rcm-v2.html: the Revenue Cycle Management page, rebuilt from the RCM reference page
// (mof-rcm.vercel.app) in the site theme, with the strongest parts of our current RCM page kept
// (sourced industry figures, physician founder, clinician testimonials). Loaded into the draft copy
// /revenue-cycle-management-copy/ only.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const v2 = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8").split(/(?=<section)/);
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error("booking form changed, missing: " + a.slice(0, 60)); return s.replace(a, b); };
let book = v2.find((s) => /^<section id="book"/.test(s)).trim().replace(/<\/div>\s*$/, "");
book = swap(book, '<span class="eyebrow">Free consultation</span><h2>Tell us what you need. <span class="hl">Pick a time.</span></h2><p class="lead">Two quick steps. A specialist confirms within one business hour.</p>',
  '<span class="eyebrow">Free billing analysis</span><h2>Find out where <span class="hl">your money is stuck</span></h2><p class="lead">Tell us about your practice and pick a time. A billing specialist reviews your claims and walks you through the report within 5 business days.</p>');
book = swap(book, '<option value="rcm">Revenue cycle management / medical billing</option>', '<option value="rcm" selected>Revenue cycle management / medical billing</option>');
book = swap(book, '<option value="standard">Standard AI, 4.5% of collections</option>', '<option value="basic">Basic, 2.5% of collections</option>');
book = swap(book, '<option value="velocity">Velocity AI, 5.0% of collections</option>', '<option value="enhanced">Enhanced, 4% of collections</option>');
book = swap(book, '<option value="enterprise">Complete Enterprise AI, 7.5% of collections</option>', '<option value="comprehensive">Comprehensive, 6% of collections</option>');
book = swap(book, "<h3>What you'll get in 30 minutes</h3><ul class=\"checklist\"><li>A short review of your practice: billing, phones, staffing and patient programs</li><li>Live demos of the services you picked (AI receptionist, ARIA billing, care management)</li><li>Clear pricing for each service</li><li>A start-up plan with dates, so nothing falls through the cracks</li><li>Answers from a physician-led team, not a script</li></ul>",
  "<h3>What your free analysis includes</h3><ul class=\"checklist\"><li>Your denial rate and the top reasons claims are denied</li><li>Unpaid claims by age, and how much is still collectible</li><li>How fast each payer pays you</li><li>Underpayments and front-desk errors to fix first</li><li>A call with a billing specialist to walk you through it</li></ul>");
book = swap(book, '<label for="h-plan">Billing plan you\'re curious about (revenue cycle only)</label>', '<label for="h-plan">Billing package you\'re curious about</label>');
if (book.split("<section").length !== 2) throw new Error("booking section not isolated");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const B = "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/";
const IMG = {
  ruhnke: B + "testimonials/michelle-ruhnke-np-pN4Fpv43KsUWxQE2h0u2GjHUHjhAC3.jpg",
  ng: B + "testimonials/federico-ng-md-jd-rph-qOL0Ck9PDsurn7nGkRXCVkUDzL0Ztt.png",
  cooley: B + "testimonials/dr-melissa-cooley-dnp-fnp-c-0VzcPP77AiWaFlPg1RJ0GosbBq5GfI.png",
  peller: B + "testimonials/dr-alicia-sue-peller-md-ahz7RRHnUCQSazDUWsFa5gdIfxHrxP.jpg",
};
const MAIN = { text: "877-581-8810", href: "tel:+1-877-581-8810" };
const DR_CAL = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2nsAaD5pKUgEy1NWtXE4SFl8Q6Z7rA6yVfoymYFplzltzFVXysHcfXohQ7HH3X-23XlsJEoMQX";
const head = (kick, h2, lead) => `<div class="mx-head"><p class="mx-kick">${kick}</p><h2>${h2}</h2>${lead ? `<p class="mx-lead">${lead}</p>` : ""}</div>`;
const li = (t) => `<li>${ic("check")}<span>${esc(t)}</span></li>`;

/* ---------- Hero: the offer on the left, a billing health snapshot that fills in on the right ---------- */
const SNAP = [["Claims paid the first time", "82%", "Goal: 95% or more", "warn"], ["Claims denied", "14%", "Goal: under 5%", "bad"], ["Days to get paid", "52", "Goal: under 40", "warn"], ["Unpaid over 90 days", "$48,200", "$31,000 still collectible", "ok"]];
const REASONS = [["Insurance not active / wrong plan", 38], ["Missing prior authorization", 27], ["Coding or modifier issue", 21]];
const hero = `<section class="mx mx-hero hp-hero2 rf-hero">
<div class="wrap mx-hero-grid">
<div class="mx-hero-text">
<p class="mx-kick">Medical billing for independent practices</p>
<h1>Get paid faster <span class="hl rc-h1-2">for the care you already gave.</span></h1>
<p class="mx-lead">We send clean claims, work every denial, chase unpaid claims and send you clear reports every week and month. Start with a free billing analysis that shows exactly where your money is stuck.</p>
<ul class="mx-ticks">
<li>${ic("check")}<span>From 2.5% of what we collect. No setup fee, no monthly minimum.</span></li>
<li>${ic("check")}<span>Free analysis report in 5 business days, no obligation</span></li>
<li>${ic("check")}<span>HIPAA Business Associate Agreement signed before we see any data</span></li>
</ul>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Get my free billing analysis</a><a class="mx-btn mx-big mx-out" href="#pricing">See pricing</a></div>
<div class="mx-callbox"><span class="mx-callbox-ic rf-ring">${ic("phone")}</span><div><p>Rather talk to a person? Call Medical Office Force:</p><a href="${MAIN.href}">${MAIN.text}</a></div></div>
</div>
<div class="rf-scene rs-snap" data-livecall role="img" aria-label="Sample billing health snapshot with demo numbers: 82% of claims paid the first time against a 95% goal, 14% denied against under 5%, 52 days to get paid against under 40, and $48,200 unpaid over 90 days of which $31,000 is still collectible. Top denial reasons: insurance not active 38%, missing prior authorization 27%, coding issue 21%.">
<div class="rf-top"><b class="rs-title">Your billing health snapshot</b><small>Sample, demo numbers</small></div>
<div class="rs-grid">${SNAP.map(([l, v, g, t], i) => `<div class="rs-stat rs-${t}" data-step="${i + 1}"><span>${esc(l)}</span><strong>${esc(v)}</strong><small>${esc(g)}</small></div>`).join("")}</div>
<div class="rs-reasons" data-step="5"><b>Top reasons claims were denied</b>
${REASONS.map(([l, p]) => `<div class="rs-bar"><span>${esc(l)}</span><i><b style="--w:${p}%"></b></i><em>${p}%</em></div>`).join("\n")}
</div>
<p class="rs-foot" data-step="6">${ic("search")}<span>Your free analysis shows your real numbers.</span></p>
</div>
</div>
</section>`;

const subnav = `<nav class="mx mx-subnav" aria-label="On this page"><div class="wrap mx-subnav-in">
<a href="#leaks">Where money leaks</a><a href="#work">What we do</a><a href="#analysis">Free analysis</a><a href="#calc">Calculator</a><a href="#pricing">Pricing</a><a href="#security">Security</a><a href="#faq-rcm">FAQ</a>
<span class="mx-subnav-cta"><a class="mx-call" href="${MAIN.href}">${ic("phone")}<span>${MAIN.text}</span></a><a class="mx-btn mx-sm" href="#book">Free analysis</a></span>
</div></nav>`;

/* ---------- Where practices lose money, with the industry numbers behind it ---------- */
const LEAKS = [
  ["Denials nobody works", "A denied claim needs a fix and a resubmission. When staff are busy, many are never worked, and the money is gone."],
  ["Unpaid claims aging out", "Claims sit unpaid for 60, 90, 120 days. Every payer has a filing deadline, and after it passes you cannot collect."],
  ["Silent underpayments", "A payer pays less than your contract says. Unless someone checks each payment, no one notices."],
  ["Errors at check-in", "Wrong insurance, an expired plan or a missing referral causes a denial before the visit even starts."],
];
const FACTS = [
  ["41%", "of providers now face claim denial rates of 10% or higher.", "Experian Health, State of Claims 2025"],
  ["50%", "say missing or inaccurate data is a top cause of denials.", "Experian Health, State of Claims 2025"],
  ["13 hrs", "a week of physician and staff time goes to about 39 prior authorizations per physician.", "American Medical Association, 2024 prior authorization survey"],
];
const leaks = `<section class="mx mx-band" id="leaks"><div class="wrap">
${head("Where practices lose money", 'Four quiet leaks <span class="hl">in your billing</span>', "These rarely show up on a simple report, but each one costs your practice money every month.")}
<div class="mx-pain rf-pain rc-leaks">${LEAKS.map(([t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
<dl class="rc-facts">${FACTS.map(([n, t, s]) => `<div><dt>${n}</dt><dd>${esc(t)}<small>Source: ${esc(s)}</small></dd></div>`).join("")}</dl>
</div></section>`;

/* ---------- What we do every month, and how AI fits ---------- */
const WORK = [
  ["file-text", "Claim submission", "We prepare and send your charge claims to every payer, and fix routine rejections."],
  ["wallet", "Payment posting", "We post insurance remittances and checks so your books always match what was paid."],
  ["repeat", "Denial management", "We find out why a claim was denied, fix it, and contact the payer to get it paid."],
  ["clock", "Unpaid claim follow-up", "We track every unpaid claim and follow up before filing deadlines pass."],
  ["chart", "Weekly and monthly reports", "Plain-language financial reports, so you always know where your money is."],
  ["award", "Year-end review", "A yearly performance report and analysis of what improved and what to fix next."],
];
const AI = [
  ["search", "Find patterns in denials", "Group denials by real cause, such as a payer, a provider or a missing referral, so we fix the source, not only the claim."],
  ["zap", "Work the right claims first", "Sort unpaid claims by dollar value and filing deadline, so time goes where the money is."],
  ["activity", "Track how fast each payer pays", "See which payers are slow, so problems are caught early."],
];
const work = `<section class="mx mx-sec" id="work"><div class="wrap">
${head("What we do every month", 'Your billing, handled <span class="hl">from claim to payment</span>', "Every package includes the core work below. Higher packages add eligibility checks, patient statements, prior authorizations and more.")}
<div class="mx-feat">${WORK.map(([i, t, d]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
<div class="rc-ai">
<div class="rc-ai-head"><span class="rc-ai-orb" aria-hidden="true">${ic("sparkles")}</span><div><h3>AI helps us work faster. <span class="hl">People make the calls.</span></h3><p>We use AI tools to spot denial patterns, sort the follow-up list and build your reports. A trained biller reviews every claim action. Your providers always make the final coding and medical decisions.</p></div></div>
<ul>${AI.map(([i, t, d]) => `<li>${ic(i)}<div><b>${esc(t)}</b><span>${esc(d)}</span></div></li>`).join("")}</ul>
</div>
</div></section>`;

/* ---------- Free analysis: what it shows and how it starts ---------- */
const SHOWS = [
  ["Denials by root cause", "Your denial rate, the top reasons, and which providers, payers or steps cause them."],
  ["Unpaid claims by age", "What is owed at 30, 60, 90 and 120+ days, and how much is still collectible."],
  ["Payer speed scorecard", "How many days each payer takes to pay you, from claim sent to money received."],
  ["Underpayments", "Payments below your contract rates. Share your fee schedules and we check them line by line."],
  ["Front-desk errors", "Eligibility, insurance and demographic mistakes that lead to denials, and how to prevent them."],
  ["Lag and clean-claim rate", "How long from visit to claim, and how many claims are paid the first time they are sent."],
];
const STEPS = [
  ["About 2 minutes", "Tell us about your practice", "Use the form below or call us. No cost, no obligation."],
  ["Same week", "Sign the BAA", "Our HIPAA Business Associate Agreement, signed before we see any patient data."],
  ["About 3 minutes", "Share billing access safely", "Create a separate login for Medical Office Force with only the access needed. Turn it off any time."],
  ["Within 5 business days", "Get your report", "A written report of your claims, denials and unpaid balances, and a call to walk you through it."],
];
const analysis = `<section class="mx mx-band" id="analysis"><div class="wrap">
${head("Your free billing analysis", 'What your free report <span class="hl">shows you</span>', "A Medical Office Force billing specialist reviews your recent claims and payments. You get a written report and a call to walk through it. There is no cost and no obligation.")}
<div class="rc-shows">${SHOWS.map(([t, d]) => `<div><span class="rc-tick">${ic("check")}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></div>`).join("")}</div>
<h3 class="rc-sub">Your free analysis in four easy steps</h3>
<ol class="mx-journey rc-steps">${STEPS.map(([w, t, d]) => `<li><span>${esc(w)}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol>
<p class="rc-cta"><a class="mx-btn mx-big rc-try" href="#book">Get my free billing analysis</a></p>
</div></section>`;

/* ---------- Calculator (runs from site.js: [data-rcmcalc]) ---------- */
const CF = [
  ["billed", "Insurance claims billed each month ($)", 10000, 1000000, 5000, 150000, "Total dollar amount of claims you send to insurance in a month."],
  ["denied", "Share of claims denied (%)", 1, 40, 1, 10, "Not sure? Leave it at 10%."],
  ["unfixed", "Share of denials never fixed and resent (%)", 0, 100, 5, 50, "Your best guess. If staff rarely have time for denials, move it up."],
  ["old", "Unpaid insurance balance older than 90 days ($)", 0, 500000, 2500, 40000, ""],
  ["collected", "Money collected each month ($)", 10000, 1000000, 5000, 100000, "Used to show what each package would cost you."],
];
const PK = [["Basic", 2.5], ["Enhanced", 4], ["Comprehensive", 6]];
const C0 = Object.fromEntries(CF.map((r) => [r[0], r[5]]));
const usd0 = (n) => "$" + Math.round(n).toLocaleString("en-US");
const D0 = { denied: (C0.billed * C0.denied) / 100, lost: ((C0.billed * C0.denied) / 100) * (C0.unfixed / 100) * 12, old: C0.old };
const calc = `<section class="mx mx-sec" id="calc"><div class="wrap">
${head("Calculator", 'How much money <span class="hl">could be stuck?</span>', "Move the sliders to match your practice. If you are not sure, leave the starting values. This is an estimate, not a promise. Your free analysis gives you the real numbers.")}
<div class="mx-roi rc-calc" data-rcmcalc data-rates="${PK.map((p) => p[1]).join(",")}">
<div class="mx-roi-in">
${CF.map(([k, l, mn, mx, st, v, h]) => `<div class="mx-field"><label for="rc-${k}">${esc(l)}</label><div class="mx-rng"><input type="range" id="rc-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input type="number" data-n="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}" aria-label="${esc(l)}"></div>${h ? `<small>${esc(h)}</small>` : ""}</div>`).join("\n")}
</div>
<div class="mx-roi-out" aria-live="polite">
<div class="mx-big3"><div><span>Denied each month</span><strong data-out="denied" data-v="${D0.denied}">${usd0(D0.denied)}</strong></div><div class="mx-cost"><span>Never fixed, per year</span><strong data-out="lost" data-v="${D0.lost}">${usd0(D0.lost)}</strong></div><div><span>Old unpaid balance</span><strong data-out="old" data-v="${D0.old}">${usd0(D0.old)}</strong></div></div>
<table class="rc-fees"><caption>What each package would cost you</caption><thead><tr><th>Package</th><th>Rate</th><th>Monthly fee</th></tr></thead><tbody>${PK.map(([n, r]) => `<tr><td>${n}</td><td>${r}%</td><td data-fee="${r}" data-v="${(C0.collected * r) / 100}">${usd0((C0.collected * r) / 100)}</td></tr>`).join("")}</tbody></table>
<p class="mx-note">Fees are a percent of money actually collected for services we manage. Not every denial can be recovered. Your free analysis shows what is really collectible.</p>
<details><summary>Show the math</summary><table data-out="math"></table></details>
<a class="mx-btn" href="#book">Get my real numbers free</a>
</div>
</div>
</div></section>`;

/* ---------- Pricing ---------- */
const PLANS = [
  { name: "Basic", rate: "2.5%", fee: "$2,500", forWho: "Practices with a front desk that already handles eligibility and statements.", lead: "Includes:",
    items: ["Charge claim submission", "Posting insurance remittances and checks", "Handling and managing claim denials", "Contacting payers to resolve denials", "Following and tracking unpaid claims", "Weekly and monthly financial reports", "Year-end performance report and analysis"] },
  { name: "Enhanced", rate: "4%", fee: "$4,000", popular: true, forWho: "Practices that want front-end checks and more of the work taken off their staff.", lead: "Everything in Basic, plus:",
    items: ["Daily eligibility and insurance checks, with benefits notification", "Monthly prior authorizations and referrals", "Posting patient payments", "Posting all hospital and testing charges", "Mailing paper (HCFA) claim forms", "Running virtual credit card payments", "Yearly check of payments against your payer contracts", "Enrolling in EFT/ERA with eligible payers", "Quarterly coding review meetings on Zoom"],
    note: "Your practice pays the clearinghouse, eligibility and software fees." },
  { name: "Comprehensive", rate: "6%", fee: "$6,000", forWho: "Practices that want billing fully handled, including patient collections.", lead: "Everything in Enhanced, plus:",
    items: ["Patient statements sent every 30 days", "Patient collections submitted and followed up", "Customized reporting", "Clearinghouse set-up and invoicing covered", "Software fee for the system we use covered by Medical Office Force"],
    note: "No clearinghouse or software fees for you to pay." },
];
const pricing = `<section class="mx mx-band" id="pricing"><div class="wrap">
${head("Pricing", 'Simple pricing: <span class="hl">a percent of what we collect</span>', "You pay only on money we actually collect for you. Pick the package that fits, and change later as you grow.")}
<div class="mx-plans">${PLANS.map((p) => `<article class="mx-plan${p.popular ? " mx-pop" : ""}">
${p.popular ? '<span class="mx-badge">Recommended</span>' : ""}<h3>${p.name}</h3>
<p class="mx-for">${esc(p.forWho)}</p>
<div class="mx-price">${p.rate}<small> of collections</small></div>
<p class="mx-note">Example: on $100,000 collected in a month, the fee is ${p.fee}.</p>
<p class="rc-incl">${esc(p.lead)}</p>
<ul>${p.items.map(li).join("")}</ul>
${p.note ? `<p class="rc-pnote">${esc(p.note)}</p>` : ""}
<a class="mx-btn${p.popular ? "" : " mx-out"}" href="#book">Free analysis for ${p.name}</a>
</article>`).join("\n")}</div>
<div class="mx-pfoot"><div><b>No setup fee, no minimum</b>You pay only a percent of money actually received for services we manage.</div><div><b>Monthly invoice</b>Invoices are sent monthly and due within 15 days.</div><div><b>Extras quoted up front</b>Credentialing, old unpaid claims from before go-live and custom work are quoted separately.</div><div><b>Fair notice</b>After the first term, either side can end the service with 30 days' written notice.</div></div>
</div></section>`;

/* ---------- Who does what, and who we serve ---------- */
const ROLES = `<section class="mx mx-sec" id="roles"><div class="wrap">
${head("No surprises", 'Who does <span class="hl">what</span>', "Clear roles from day one, written into our service agreement.")}
<div class="mx-cmp">
<div class="mx-after"><h3>Medical Office Force does</h3><ul>${["Prepare and send clean claims", "Fix rejections and work routine denials and first-level appeals", "Post payments from remittances, checks and deposits", "Follow up on every unpaid claim we send", "Send weekly and monthly reports and review them with you", "Protect your data under a signed BAA"].map(li).join("")}</ul></div>
<div class="mx-before rc-you"><h3>Your practice does</h3><ul>${["Complete and sign visit notes on time", "Make final coding and medical necessity decisions", "Keep payer enrollment and credentialing current (or add it as an extra)", "Share insurance details, EOBs and deposit reports", "Give each person their own login, never shared"].map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
</div>
<div class="rc-serve">
<div><h3>Built for independent practices and clinics</h3><p>Solo doctors, small groups and specialty practices that want billing handled by people who know medicine.</p>
<ul class="rc-chips">${["Primary care", "Cardiology", "Nephrology", "Behavioral health", "Specialty practices", "Rural health clinics", "FQHCs", "Solo physicians"].map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
<div class="rc-for"><div><b>For practice owners and doctors</b><ul>${["One simple report each month: what was billed, paid, denied and still owed", "Our fee is a percent of what we collect, so we only do well when you do", "Year-end performance review to plan the next year"].map(li).join("")}</ul></div>
<div><b>For office and billing managers</b><ul>${["We take the denial and follow-up work off your desk", "Weekly reports so you always know where every claim stands", "Clear list of what we need from your team, and when"].map(li).join("")}</ul></div></div>
</div>
</div></section>`;

/* ---------- Client stories and the physician founder ---------- */
const STORIES = [
  [IMG.ruhnke, "Michelle Ruhnke, NP", "My Health Family Practice", "Medical Office Force has been a valued partner in managing our practice's revenue cycle, providing consistent support with billing and claims follow-up. We appreciate their team's attention to detail and clear communication, which allow us to spend more time focused on our patients."],
  [IMG.ng, "Federico Ng, MD, JD, RPh", "Physician and MOF partner", "Having Medical Office Force on my team, I never knew that life could be so good. Their RCM services are top-notch. Glad to be part of the MOF family."],
  [IMG.cooley, "Dr. Melissa Cooley, DNP, FNP-C", "Family nurse practitioner", "We've really enjoyed partnering with Medical Office Force for revenue cycle management (RCM). Their team is responsive, easy to work with, and keeps us informed about our billing and claims."],
  [IMG.peller, "Dr. Alicia Sue Peller, MD", "Pediatrician and adolescent medicine specialist", "Medical Office Force has done an outstanding job improving our patients' health, monitoring their medical needs, and keeping us informed. They seamlessly augment our care, and we enthusiastically endorse their services to other doctors."],
];
const stories = `<section class="mx mx-stories mx-band" id="stories"><div class="wrap">
${head("Client stories", 'What our <span class="hl">clients say</span>')}
<div class="mx-story-grid">${STORIES.map(([img, n, r, q]) => `<figure class="mx-story"><img src="${img}" alt="${esc(n)}" width="96" height="96" loading="lazy"><blockquote>“${esc(q)}”</blockquote><figcaption><b>${esc(n)}</b><span>${esc(r)}</span></figcaption></figure>`).join("")}</div>
<div class="rc-talk">
<div><h3>Want to talk to a client first?</h3><p>We are glad to connect you with a practice we work with, so you can ask them anything before you decide.</p><p class="rc-talk-links"><a href="${MAIN.href}">${ic("phone")}<span>Call ${MAIN.text}</span></a><a href="mailto:contact@medicalofficeforce.com?subject=Client%20reference%20for%20billing">${ic("message")}<span>Ask by email</span></a></p></div>
<div class="rc-dr"><span class="rc-dr-av" aria-hidden="true">SA</span><div><b>Talk physician to physician</b><p>Medical Office Force was founded by Dr. Subodh Agrawal, a cardiologist who runs independent practices in Athens, Georgia. In 15 minutes he reviews your billing workflow with you.</p><a class="mx-btn mx-out" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("calendar")}<span>Book 15 minutes with Dr. Agrawal</span></a></div></div>
</div>
</div></section>`;

/* ---------- Security ---------- */
const SEC = [
  ["file-text", "BAA first", "You sign our HIPAA Business Associate Agreement before we see any patient data. You get a copy right away."],
  ["lock", "A separate login for us", "We ask you to create a separate user for Medical Office Force, with only the access needed. You can turn it off any time."],
  ["eye", "Minimum necessary", "We look only at what we need for billing. We never sell or share your data."],
  ["shield-check", "You own your data", "Your patient records and practice data belong to you. When service ends, you get a standard data export."],
  ["handshake", "Honest about results", "No billing company can promise that a payer will pay. We promise careful work and clear monthly numbers you can check."],
];
const security = `<section class="mx mx-sec" id="security"><div class="wrap">
${head("Security and privacy", 'How we protect <span class="hl">your data</span>', "You are trusting us with patient and financial information. Here is exactly how we handle it.")}
<div class="mx-feat rc-sec">${SEC.map(([i, t, d]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- FAQ ---------- */
const FAQ = [
  ["Is the billing analysis really free?", "Yes. There is no cost and no obligation. We review your recent claims, denials and unpaid balances, send you a written report and walk you through it on a call."],
  ["Why do I have to sign a BAA first?", "HIPAA requires a Business Associate Agreement before a billing company can see patient information. Signing it first protects your patients and your practice."],
  ["How do you get access to our billing system?", "After the BAA is signed, you create a separate login for Medical Office Force with only the access needed. If your system uses a sign-in code, we set it up with you on a short call. You can turn our access off at any time."],
  ["What is the percent charged on?", "It is charged on money actually received for services we manage, including insurance and patient payments. Refunds, returned overpayments, grants, incentive payments and old unpaid claims from before we started are not included, unless we agree otherwise in writing."],
  ["What is not included in the price?", "Credentialing and payer enrollment, cleanup of old unpaid claims from before go-live, custom interfaces and custom reports are quoted separately. Each package card shows which fees, such as clearinghouse or software fees, your practice pays."],
  ["Who makes the coding decisions?", "Your providers make the final coding and medical necessity decisions. We flag missing information and common coding problems, and we never practice medicine."],
  ["Can you guarantee how much we will collect?", "No honest billing company can promise a payer will pay. We use careful, proven work and show you the numbers every month, including denial rate, days to get paid and unpaid claims by age."],
  ["Who owns our data?", "You do. Your patient records and practice data belong to you, and when service ends you get a standard data export."],
  ["How do we end the service?", "After the first term, either side can end the service with 30 days' written notice."],
];
const faq = `<section class="mx mx-sec" id="faq-rcm"><div class="wrap mx-faq-wrap">
${head("Questions", 'Frequently asked <span class="hl">questions</span>')}
<div class="mx-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
</div></section>`;

const final = `<section class="hp-final">
<div class="wrap"><div class="hp-final-band">
<div><h2>Find out where your money is stuck.</h2><p>The billing analysis is free, with no obligation. You get a written report within 5 business days and a call to walk you through it.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="#book">Get my free billing analysis</a><a class="hp-final-call" href="${MAIN.href}">${ic("phone")}<span>Or call ${MAIN.text}</span></a><a class="hp-final-call" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("stethoscope")}<span>Or book 15 minutes with Dr. Agrawal</span></a></div>
</div></div>
</section>`;

const html = `<div class="hp-page hp-ai hp-rcm">\n${[hero, subnav, leaks, work, analysis, calc, pricing, ROLES, stories, security, faq, book, final].join("\n")}\n</div>`;
fs.writeFileSync(path.join(root, "content", "rcm-v2.html"), html);
console.log(`rcm-v2: ${html.length} characters`);

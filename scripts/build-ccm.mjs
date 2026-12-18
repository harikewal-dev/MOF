// Builds content/ccm-v2.html: Care Management & Monitoring (CCM, RPM, RTM) in the same system as the other service pages.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const v2 = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8").split(/(?=<section)/);
let book = v2.find((s) => /^<section id="book"/.test(s)).trim().replace(/<\/div>\s*$/, "");
book = book.replace(/<span class="eyebrow">[^<]*<\/span><h2>[\s\S]*?<\/p>/, '<span class="eyebrow">Free program review</span><h2>See how many of your patients <span class="hl">qualify today</span></h2><p class="lead">Tell us about your practice and pick a time. We show you how many patients likely qualify, what the program could bring in, and exactly what your team would and would not have to do.</p>');
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const li = (t) => `<li>${ic("check")}<span>${esc(t)}</span></li>`;
const head = (k, h, l) => `<div class="mx-head"><p class="mx-kick">${k}</p><h2>${h}</h2>${l ? `<p class="mx-lead">${l}</p>` : ""}</div>`;
const MAIN = { t: "877-581-8810", h: "tel:+1-877-581-8810" };
const DR = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2nsAaD5pKUgEy1NWtXE4SFl8Q6Z7rA6yVfoymYFplzltzFVXysHcfXohQ7HH3X-23XlsJEoMQX";
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");

const hero = `<section class="mx mx-hero hp-hero2 rf-hero"><div class="wrap mx-hero-grid"><div class="mx-hero-text">
<p class="mx-kick">Care management and remote monitoring for independent practices</p>
<h1>Better care between visits. <span class="hl rc-h1-2">New revenue every month.</span></h1>
<p class="mx-lead">Our US-based care managers call your chronic-care patients every month, watch their home readings, and flag problems to you early. Your practice bills Medicare for the time, and your patients feel looked after.</p>
<ul class="mx-ticks">${["Chronic Care Management (CCM), Remote Patient Monitoring (RPM) and Remote Therapeutic Monitoring (RTM)", "Care managers, devices, enrollment and documentation handled for you", "Your providers stay in charge of every medical decision"].map(li).join("")}</ul>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Get my free program review</a><a class="mx-btn mx-big mx-out" href="#calc">See what it could bring in</a></div>
<div class="mx-callbox"><span class="mx-callbox-ic rf-ring">${ic("phone")}</span><div><p>Rather talk to a person? Call Medical Office Force:</p><a href="${MAIN.h}">${MAIN.t}</a></div></div>
</div>
<div class="rf-scene rs-snap" data-livecall role="img" aria-label="Sample care manager dashboard with demo numbers: 142 patients enrolled, 96% reached this month, 3 high blood pressure alerts sent to the provider today.">
<div class="rf-top"><b class="rs-title">Today's care dashboard</b><small>Sample, demo numbers</small></div>
<div class="rs-grid">${[["Patients enrolled", "142", "CCM and RPM"], ["Reached this month", "96%", "monthly check-in calls"], ["Readings received", "1,870", "blood pressure, glucose, weight"], ["Alerts to provider", "3", "sent within the hour"]].map(([l, v, g], i) => `<div class="rs-stat rs-ok" data-step="${i + 1}"><span>${l}</span><strong>${v}</strong><small>${g}</small></div>`).join("")}</div>
<div class="gw-review" data-step="5"><div><b>Alert: Robert T., blood pressure 172/98</b></div><p>Care manager called the patient, confirmed the reading and sent it to Dr. Patel. Medication review booked for Thursday.</p><small>${ic("check")}Logged in the chart for billing</small></div>
</div></div></section>`;

const subnav = `<nav class="mx mx-subnav" aria-label="On this page"><div class="wrap mx-subnav-in"><a href="#why">Why it matters</a><a href="#programs">Programs</a><a href="#how">How it works</a><a href="#calc">Calculator</a><a href="#roles">Who does what</a><a href="#faq-ccm">FAQ</a><span class="mx-subnav-cta"><a class="mx-call" href="${MAIN.h}">${ic("phone")}<span>${MAIN.t}</span></a><a class="mx-btn mx-sm" href="#book">Free review</a></span></div></nav>`;

const why = `<section class="mx mx-band" id="why"><div class="wrap">
${head("Sound familiar?", 'Your chronic patients need more than <span class="hl">a visit every 3 months</span>', "Most problems with blood pressure, diabetes and heart failure start between visits. Medicare pays practices to look after patients in that time, but most small practices do not have the staff to do it.")}
<div class="mx-pain rf-pain rc-leaks">${[["Problems found too late", "A high reading or missed medicine turns into an ER visit before anyone at the practice hears about it."], ["No staff to make the calls", "Monthly check-ins, documentation and time tracking take hours your team does not have."], ["Revenue left unclaimed", "Medicare pays for care management every month, but many eligible patients are never enrolled."], ["Devices and data are a hassle", "Ordering devices, teaching patients and watching readings every day is a full-time job."]].map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join("")}</div>
</div></section>`;

const programs = `<section class="mx mx-sec" id="programs"><div class="wrap">
${head("Three programs, one team", 'Choose the programs <span class="hl">that fit your patients</span>', "Many patients qualify for more than one. We help you choose and run them together.")}
<div class="mx-feat va-sec">${[["heart-pulse", "Chronic Care Management (CCM)", "Monthly calls from a care manager for patients with two or more chronic conditions: medicines, symptoms, appointments and a care plan your provider approves.", "/chronic-care-management/"], ["activity", "Remote Patient Monitoring (RPM)", "Cellular blood pressure cuffs, glucose meters and scales send readings automatically. We watch them every day and alert you to anything out of range.", "/remote-patient-monitoring/"], ["bone", "Remote Therapeutic Monitoring (RTM)", "Tracks therapy, pain and medicine adherence between visits, for musculoskeletal and respiratory care.", "/remote-therapeutic-monitoring/"]].map(([i, t, d, u]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${t}</h3><p>${d}</p><a class="pm-when" href="${u}">Learn more${ic("arrow-right")}</a></div>`).join("")}</div>
</div></section>`;

const how = `<section class="mx mx-band" id="how"><div class="wrap">
${head("How it works", 'Live in about <span class="hl">30 days</span>')}
<ol class="mx-journey rc-steps">${[["About 30 minutes", "Free program review", "We look at your patient mix and show you who likely qualifies."], ["Before any access", "Sign the BAA", "We sign a HIPAA Business Associate Agreement before we see patient information."], ["Weeks 2 to 4", "Enroll patients", "We explain the program, get each patient's consent and ship devices where needed."], ["Every month", "Care, alerts and billing", "Monthly calls, daily reading checks, alerts to your provider, and time logged for billing."]].map(([w, t, d]) => `<li><span>${w}</span><b>${t}</b><p>${d}</p></li>`).join("")}</ol>
<p class="rc-cta"><a class="mx-btn mx-big rc-try" href="#book">Get my free program review</a></p>
</div></section>`;

const CF = [["pts", "Patients with 2 or more chronic conditions", 20, 1000, 10, 200, "Diabetes, high blood pressure, heart failure, COPD and similar."], ["enr", "Share who enroll (%)", 10, 80, 5, 40, "Patients must agree to take part. 30% to 50% is common."], ["pay", "Average monthly payment per enrolled patient ($)", 20, 150, 5, 60, "An estimate. Check your local Medicare rates; we confirm them in your review."]];
const v = Object.fromEntries(CF.map((r) => [r[0], r[5]])), enrolled = Math.round(v.pts * v.enr / 100), mo = enrolled * v.pay;
const calc = `<section class="mx mx-sec" id="calc"><div class="wrap">
${head("Calculator", 'What a care program <span class="hl">could bring in</span>', "Move the sliders to match your practice. This is an estimate, not a promise. Your free review uses your real patient mix and local rates.")}
<div class="mx-roi rc-calc" data-ccmcalc><div class="mx-roi-in">
${CF.map(([k, l, mn, mx, st, val, h]) => `<div class="mx-field"><label for="cc-${k}">${l}</label><div class="mx-rng"><input type="range" id="cc-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${val}"><input type="number" data-n="${k}" min="${mn}" max="${mx}" step="${st}" value="${val}" aria-label="${l}"></div><small>${h}</small></div>`).join("\n")}
</div><div class="mx-roi-out" aria-live="polite">
<div class="mx-big3"><div><span>Patients enrolled</span><strong data-out="enr">${enrolled}</strong></div><div><span>Billed each month</span><strong data-out="mo">${usd(mo)}</strong></div><div><span>Billed each year</span><strong data-out="yr">${usd(mo * 12)}</strong></div></div>
<p class="mx-note">Patients enrolled × average monthly payment. Billing depends on documented time, consent and each payer's rules. No specific amount is guaranteed.</p>
<a class="mx-btn" href="#book">Get my real numbers free</a>
</div></div>
</div></section>`;

const roles = `<section class="mx mx-band" id="roles"><div class="wrap">
${head("No surprises", 'Who does <span class="hl">what</span>')}
<div class="mx-cmp"><div class="mx-after"><h3>Medical Office Force does</h3><ul>${["Find eligible patients and explain the program", "Get and record each patient's consent", "Ship devices and teach patients to use them", "Monthly care calls and daily reading checks", "Alert your provider to anything out of range", "Log time and prepare documentation for billing"].map(li).join("")}</ul></div>
<div class="mx-before rc-you"><h3>Your practice does</h3><ul>${["Approve each patient's care plan", "Make every medical decision and medication change", "Review alerts we send you", "Bill for the service, or let our billing team do it"].map((t) => `<li>${t}</li>`).join("")}</ul></div></div>
</div></section>`;

const FAQ = [["Which patients qualify for CCM?", "Medicare patients with two or more chronic conditions expected to last at least 12 months, such as diabetes, high blood pressure, heart failure or COPD. Each patient must agree to take part."], ["Who are the care managers?", "Trained care managers working under your providers' supervision, as Medicare requires. They never diagnose or change treatment; they report to your provider."], ["What do patients pay?", "Medicare's usual cost sharing can apply. We explain this to each patient before they agree, so there are no surprises."], ["Do you supply the monitoring devices?", "Yes. Cellular devices that send readings automatically, with no app or Wi-Fi needed, shipped to the patient's home."], ["Is our patient data safe?", "We sign a HIPAA Business Associate Agreement before we see any patient information, and use only what the work needs."], ["What does it cost the practice?", "It depends on how many patients you enroll and which programs you run. Your free review gives you a written quote."]];
const faq = `<section class="mx mx-sec" id="faq-ccm"><div class="wrap mx-faq-wrap">${head("Questions", 'Frequently asked <span class="hl">questions</span>')}<div class="mx-faq">${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div></section>`;

const final = `<section class="hp-final"><div class="wrap"><div class="hp-final-band">
<div><h2>Care for your patients between visits.</h2><p>Your free review shows how many patients qualify and what the program could bring in, with no obligation.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="#book">Get my free program review</a><a class="hp-final-call" href="${MAIN.h}">${ic("phone")}<span>Or call ${MAIN.t}</span></a><a class="hp-final-call" href="${DR}" target="_blank" rel="noopener">${ic("stethoscope")}<span>Or book 15 minutes with Dr. Agrawal</span></a></div>
</div><p class="hp-final-legal">Dashboard and calculator numbers are examples only. Eligibility, billing and payment depend on Medicare and payer rules, documentation and patient consent. Care managers do not provide diagnosis or treatment.</p></div></section>`;

const html = `<div class="hp-page hp-ai hp-rcm hp-growth hp-va hp-ccm">\n${[hero, subnav, why, programs, how, calc, roles, faq, book, final].join("\n")}\n</div>`;
fs.writeFileSync(path.join(root, "content", "ccm-v2.html"), html);
console.log("ccm-v2", html.length);

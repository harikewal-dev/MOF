// Builds content/va-v2.html: the Virtual Assistant (virtual staffing) page, rebuilt from the reference page
// (mof-virtual-assistant.vercel.app) in the site theme, keeping the useful parts of our current
// /virtual-staffing-solutions/ page (billers and coders on request, pairing with the AI receptionist).
// Loaded into the draft copy /virtual-staffing-solutions-copy/ only; the live page is untouched.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const v2 = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8").split(/(?=<section)/);
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error("booking form changed, missing: " + a.slice(0, 60)); return s.replace(a, b); };
let book = v2.find((s) => /^<section id="book"/.test(s)).trim().replace(/<\/div>\s*$/, "");
book = swap(book, '<span class="eyebrow">Free consultation</span><h2>Tell us what you need. <span class="hl">Pick a time.</span></h2><p class="lead">Two quick steps. A specialist confirms within one business hour.</p>',
  '<span class="eyebrow">Free planning call</span><h2>Request your <span class="hl">virtual assistant</span></h2><p class="lead">Tell us about your practice and the tasks you want help with, then pick a time. The planning call is free, with no obligation.</p>');
book = swap(book, '<option value="staffing">Virtual staffing</option>', '<option value="staffing" selected>Virtual staffing</option>');
book = swap(book, '<label for="h-plan">Billing plan you\'re curious about (revenue cycle only)</label>', '<label for="h-plan">Plan you\'re interested in</label>');
book = swap(book, '<option value="standard">Standard AI, 4.5% of collections</option>', '<option value="va-full">Full time, $9 an hour</option>');
book = swap(book, '<option value="velocity">Velocity AI, 5.0% of collections</option>', '<option value="va-part">Part time, $12 an hour</option>');
book = swap(book, '<option value="enterprise">Complete Enterprise AI, 7.5% of collections</option>', "");
book = swap(book, "<h3>What you'll get in 30 minutes</h3><ul class=\"checklist\"><li>A short review of your practice: billing, phones, staffing and patient programs</li><li>Live demos of the services you picked (AI receptionist, ARIA billing, care management)</li><li>Clear pricing for each service</li><li>A start-up plan with dates, so nothing falls through the cracks</li><li>Answers from a physician-led team, not a script</li></ul>",
  "<h3>What happens next</h3><ul class=\"checklist\"><li>Today: you fill in this short form</li><li>Within 1 business day: a 30-minute planning call about your tasks and systems</li><li>We sign the HIPAA Business Associate Agreement</li><li>Your assistant is matched and trained on your system, in about 2 weeks</li><li>Go live on your schedule, with manager check-ins</li></ul>");
if (book.split("<section").length !== 2) throw new Error("booking section not isolated");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const MAIN = { text: "877-581-8810", href: "tel:+1-877-581-8810" };
const DR_CAL = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2nsAaD5pKUgEy1NWtXE4SFl8Q6Z7rA6yVfoymYFplzltzFVXysHcfXohQ7HH3X-23XlsJEoMQX";
const head = (kick, h2, lead) => `<div class="mx-head"><p class="mx-kick">${kick}</p><h2>${h2}</h2>${lead ? `<p class="mx-lead">${lead}</p>` : ""}</div>`;
const li = (t) => `<li>${ic("check")}<span>${esc(t)}</span></li>`;
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const RATE = { full: 9, part: 12, hellorache: 9.5, portiva: 10 };
const perMonth = (rate, hours) => (rate * hours * 52) / 12;

/* ---------- Hero: the offer, and a sample day that fills in ---------- */
const DAY = [["46", "Calls answered"], ["19", "Appointments booked"], ["7", "Prior auths sent"], ["28", "Insurance checks"], ["12", "Refill requests sent to nurse"], ["0", "Missed voicemails"]];
const LOG = [["8:05 AM", "Returned overnight voicemails and booked 4 visits"], ["10:40 AM", "MRI prior auth approved. Patient told."], ["1:15 PM", "Checked insurance for tomorrow's patients"], ["4:30 PM", "Sent reminder texts for tomorrow's schedule"]];
const hero = `<section class="mx mx-hero hp-hero2 rf-hero">
<div class="wrap mx-hero-grid">
<div class="mx-hero-text">
<p class="mx-kick">For independent medical practices</p>
<h1>A trained virtual assistant <span class="hl rc-h1-2">for your front office.</span></h1>
<p class="mx-lead">Your own dedicated assistant handles calls, appointments, prior authorizations, insurance checks and paperwork, so your staff can focus on the patients in front of them.</p>
<ul class="mx-ticks">
<li>${ic("check")}<span>Full time: $9 an hour, 40 hours a week</span></li>
<li>${ic("check")}<span>Part time: $12 an hour, at least 4 hours a day or 20 hours a week</span></li>
<li>${ic("check")}<span>HIPAA-trained. We sign a Business Associate Agreement with your practice.</span></li>
</ul>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Request my assistant</a><a class="mx-btn mx-big mx-out" href="#calc">See what I would save</a></div>
<div class="mx-callbox"><span class="mx-callbox-ic rf-ring">${ic("phone")}</span><div><p>Rather talk to a person? Call Medical Office Force:</p><a href="${MAIN.href}">${MAIN.text}</a></div></div>
</div>
<div class="rf-scene rs-snap va-day" data-livecall role="img" aria-label="Sample day with demo numbers for Maria, a virtual medical assistant working 8 AM to 5 PM: 46 calls answered, 19 appointments booked, 7 prior authorizations sent, 28 insurance checks, 12 refill requests sent to the nurse and 0 missed voicemails.">
<div class="rf-top"><b class="rs-title">A day with your assistant</b><small>Sample, demo numbers</small></div>
<div class="gw-prac" data-step="1"><span class="gw-av" aria-hidden="true">MA</span><div><b>Maria, your virtual assistant</b><small>Today, 8 AM to 5 PM, your time zone</small></div><span class="va-live"><i></i>Working</span></div>
<div class="va-stats" data-step="2">${DAY.map(([n, l]) => `<div${n === "0" ? ' class="va-zero"' : ""}><strong>${n}</strong><span>${esc(l)}</span></div>`).join("")}</div>
<ol class="va-log">${LOG.map(([t, d], i) => `<li data-step="${i + 3}"><time>${t}</time><span>${esc(d)}</span></li>`).join("")}</ol>
</div>
</div>
</section>`;

const subnav = `<nav class="mx mx-subnav" aria-label="On this page"><div class="wrap mx-subnav-in">
<a href="#tasks">Tasks</a><a href="#how">How it works</a><a href="#calc">Calculator</a><a href="#pricing">Pricing</a><a href="#compare">Compare</a><a href="#security">HIPAA &amp; BAA</a><a href="#faq-va">FAQ</a>
<span class="mx-subnav-cta"><a class="mx-call" href="${MAIN.href}">${ic("phone")}<span>${MAIN.text}</span></a><a class="mx-btn mx-sm" href="#book">Get started</a></span>
</div></nav>`;

/* ---------- Sound familiar? ---------- */
const PAIN = [
  ["Phones go to voicemail", "Patients who cannot get through often call the next practice on the list."],
  ["Prior auths pile up", "Every delay pushes back procedures, medicines and payments."],
  ["Hiring is slow and costly", "Wages, payroll taxes, benefits, training and sick-day cover add up fast."],
  ["Your staff are burning out", "Hours on hold with insurers, instead of helping the patients in front of them."],
];
const pain = `<section class="mx mx-band" id="why"><div class="wrap">
${head("Sound familiar?", 'Your front desk <span class="hl">cannot do it all</span>', "Small practices lose patients and money when calls go unanswered, prior auths stall and staff are stretched too thin.")}
<div class="mx-pain rf-pain rc-leaks">${PAIN.map(([t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- What your assistant handles ---------- */
const TASKS = [
  ["phone", "Incoming calls", "Answers calls, takes messages, returns voicemails and sends clinical questions to your staff."],
  ["calendar", "Appointments", "Books, moves and cancels visits, fills open slots from your waitlist and sends reminders."],
  ["clipboard-clock", "Prior authorizations", "Gathers the notes each payer needs, submits through the portal, follows up and tells you the result."],
  ["shield-check", "Insurance checks", "Checks eligibility and benefits before visits and updates insurance details."],
  ["repeat", "Referrals", "Sends and tracks referrals and makes sure the notes come back to the chart."],
  ["pill", "Refill requests", "Collects refill requests and queues them for your provider to approve."],
  ["user-plus", "New patient intake", "Registers new patients, sends intake forms and collects insurance cards."],
  ["file-text", "Fax, portal and email inbox", "Sorts faxes, labs and messages, files them and flags anything urgent."],
  ["wallet", "Billing follow-up", "Calls about balances, sets up approved payment plans and checks unpaid claims."],
];
const tasks = `<section class="mx mx-sec" id="tasks"><div class="wrap">
${head("What your assistant handles", 'Calls, appointments, prior auths <span class="hl">and much more</span>', "Your assistant works in your phone system, EMR and payer portals, using your scripts and rules. You choose the tasks.")}
<div class="mx-feat va-tasks">${TASKS.map(([i, t, d]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
<p class="va-limit">${ic("stethoscope")}<span><b>Clinical work stays with your team.</b> Your assistant never gives medical advice, triages symptoms or makes clinical decisions. Callers with an emergency are told to hang up and dial 911.</span></p>
<div class="va-more">
<div><h3>Need a biller, coder or scheduler instead?</h3><p>We also provide trained remote medical billing specialists, coders, appointment schedulers and data entry staff, managed by Medical Office Force.</p><a href="#book">Ask about other roles${ic("arrow-right")}</a></div>
<div><h3>Pair it with the AI receptionist</h3><p>The AI answers every call, day and night. Your assistant handles the follow-up work during the day.</p><a href="/ai-voice-agent-for-healthcare/">See the AI receptionist${ic("arrow-right")}</a></div>
</div>
</div></section>`;

/* ---------- How it works ---------- */
const STEPS = [["About 30 minutes", "Free planning call", "We learn your practice, your systems and the tasks you want help with."], ["Before any access", "Sign the BAA", "We sign a HIPAA Business Associate Agreement before your assistant sees any patient information."], ["About 2 weeks", "Match and train", "We match your assistant and train them on your EMR, your scripts and the way you work."], ["Your schedule", "Go live", "Your assistant starts on your hours, with manager check-ins and ongoing support."]];
const how = `<section class="mx mx-band" id="how"><div class="wrap">
${head("How it works", 'Four simple steps to <span class="hl">your new assistant</span>')}
<ol class="mx-journey rc-steps">${STEPS.map(([w, t, d]) => `<li><span>${esc(w)}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol>
<p class="rc-cta"><a class="mx-btn mx-big rc-try" href="#book">Book my free planning call</a></p>
</div></section>`;

/* ---------- Cost calculator (site.js [data-vacalc]); starting results worked out here too ---------- */
const CF = [["hours", "Hours of help each week", 20, 80, 5, 40, "Under 40 hours uses the part-time rate, $12 an hour. 40 or more uses the full-time rate, $9 an hour."], ["wage", "In-house hourly wage ($)", 15, 40, 0.5, 22, "The US median for medical secretaries is about $22 an hour (BLS, 2025)."], ["extra", "Payroll taxes and benefits on top of wages (%)", 0, 50, 1, 25, ""]];
const V0 = Object.fromEntries(CF.map((r) => [r[0], r[5]]));
const C0 = (() => {
  const rate = V0.hours >= 40 ? RATE.full : RATE.part, mof = perMonth(rate, V0.hours), inhouse = perMonth(V0.wage * (1 + V0.extra / 100), V0.hours);
  const hr = perMonth(RATE.hellorache, V0.hours), pv = perMonth(RATE.portiva, V0.hours), max = Math.max(mof, inhouse, hr, pv);
  return { rate, mof, inhouse, hr, pv, save: (inhouse - mof) * 12, w: (n) => ((n / max) * 100).toFixed(2) + "%" };
})();
const calc = `<section class="mx mx-sec" id="calc"><div class="wrap">
${head("Cost calculator", 'See what you would pay, <span class="hl">and what you would save</span>', "Move the sliders to match your practice. We compare your cost with hiring in-house and with two other companies' published rates.")}
<div class="mx-roi rc-calc" data-vacalc data-full="${RATE.full}" data-part="${RATE.part}" data-hr="${RATE.hellorache}" data-pv="${RATE.portiva}">
<div class="mx-roi-in">
${CF.map(([k, l, mn, mx, st, v, h]) => `<div class="mx-field"><label for="va-${k}">${esc(l)}</label><div class="mx-rng"><input type="range" id="va-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input type="number" data-n="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}" aria-label="${esc(l)}"></div>${h ? `<small>${esc(h)}</small>` : ""}</div>`).join("\n")}
</div>
<div class="mx-roi-out" aria-live="polite">
<div class="mx-big3"><div><span>Your assistant, per month</span><strong data-out="mof" data-v="${C0.mof}">${usd(C0.mof)}</strong></div><div class="mx-cost"><span>Hiring in-house, per month</span><strong data-out="inhouse" data-v="${C0.inhouse}">${usd(C0.inhouse)}</strong></div><div><span>You save, per year</span><strong data-out="save" data-v="${C0.save}">${usd(C0.save)}</strong></div></div>
<div class="mx-bars va-bars">
<div class="va-us"><span>Medical Office Force</span><i><b data-bar="mof" style="width:${C0.w(C0.mof)}"></b></i><em data-out="mof2">${usd(C0.mof)}</em></div>
<div><span>HelloRache</span><i><b data-bar="hr" style="width:${C0.w(C0.hr)}"></b></i><em data-out="hr">${usd(C0.hr)}</em></div>
<div><span>Portiva (from)</span><i><b data-bar="pv" style="width:${C0.w(C0.pv)}"></b></i><em data-out="pv">${usd(C0.pv)}</em></div>
<div><span>Hiring in-house</span><i><b class="mx-bar-cost" data-bar="inhouse" style="width:${C0.w(C0.inhouse)}"></b></i><em data-out="inhouse2">${usd(C0.inhouse)}</em></div>
</div>
<p class="mx-note" data-out="rate">Rate used: $${C0.rate} an hour (${C0.rate === RATE.full ? "full time" : "part time"}). Monthly cost is the hourly rate × hours × 52 weeks ÷ 12. Estimates only.</p>
<details><summary>Show the math</summary><table data-out="math"></table></details>
<a class="mx-btn" href="#book">Request my assistant</a>
</div>
</div>
</div></section>`;

/* ---------- Pricing ---------- */
const PLANS = [
  { name: "Full time", price: "$9", popular: true, badge: "Best value", forWho: "For practices that need help all day, every day.", example: `About ${usd(perMonth(9, 40))} a month for 40 hours a week.`,
    items: ["40 hours a week", "One dedicated assistant who learns your practice", "Works in your EMR, phone system and payer portals", "Prior authorizations and insurance checks included", "HIPAA-trained and background-checked", "Business Associate Agreement signed with your practice", "Manager check-ins and ongoing support"] },
  { name: "Part time", price: "$12", forWho: "For practices that need cover for busy hours or part of the week.", example: `About ${usd(perMonth(12, 20))} a month for 20 hours a week.`,
    items: ["At least 4 hours a day or 20 hours a week", "One dedicated assistant who learns your practice", "Works in your EMR, phone system and payer portals", "Prior authorizations and insurance checks included", "HIPAA-trained and background-checked", "Business Associate Agreement signed with your practice", "Move to full time any time"] },
];
const ADDONS = [
  ["phone", "AI Receptionist", "After-hours and overflow call answering. From $250 a month.", "/ai-voice-agent-for-healthcare/"],
  ["wallet", "Medical billing", "Claims, denials and payments handled. From 2.5% of what we collect.", "/revenue-cycle-management/"],
  ["star", "Website and Google reviews", "Get found and booked online. From $400 a month.", "/digital-marketing-solutions/"],
];
const pricing = `<section class="mx mx-band" id="pricing"><div class="wrap">
${head("Simple pricing", 'Pay by the hour. <span class="hl">No surprises.</span>', "One dedicated assistant, trained on your practice. Choose full time or part time.")}
<div class="mx-plans gw-plans">${PLANS.map((p) => `<article class="mx-plan${p.popular ? " mx-pop" : ""}">
${p.badge ? `<span class="mx-badge">${p.badge}</span>` : ""}<h3>${p.name}</h3>
<p class="mx-for">${esc(p.forWho)}</p>
<div class="mx-price">${p.price}<small> an hour</small></div>
<p class="mx-note">${esc(p.example)}</p>
<ul>${p.items.map(li).join("")}</ul>
<a class="mx-btn${p.popular ? "" : " mx-out"}" href="#book">Request my assistant</a>
</article>`).join("\n")}</div>
<div class="gw-addons">${ADDONS.map(([i, t, d, h]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p><a href="${h}">Learn more${ic("arrow-right")}</a></div>`).join("")}</div>
<div class="mx-pfoot"><div><b>No setup fee</b>Matching, training and onboarding are included.</div><div><b>BAA signed</b>Medical Office Force signs a HIPAA BAA with your practice.</div><div><b>Simple to change</b>Move between part time and full time as your needs change.</div><div><b>30 days' notice</b>End the service with 30 days' written notice.</div></div>
</div></section>`;

/* ---------- Compare ---------- */
const CMP = [
  ["Full-time hourly rate", "$9 an hour, 40 hours a week", "$9.50 an hour, flat", "From $10 an hour, depends on hours and tasks"],
  ["Full-time monthly cost", usd(perMonth(9, 40)), usd(perMonth(9.5, 40)), "From " + usd(perMonth(10, 40))],
  ["Part-time option", "$12 an hour, at least 20 hours a week", "Not published", "Not published"],
  ["Business Associate Agreement", "Medical Office Force signs one with your practice", "Each assistant signs; HelloRache says it does not sign one itself", "Not stated"],
  ["HIPAA training", "Before starting and every year", "Yes, with certificates", "Yes"],
  ["Prior authorizations", "Included in the hourly rate", "Ask about it", "Listed as a service"],
  ["Setup fee", "None", "None", "Not published"],
  ["Contract", "30 days' written notice", "No contract, billed weekly", "Not published"],
  ["Other services", "AI receptionist, billing, websites and reviews", "Assistants and scribes", "Assistants, scribes and billing"],
];
const compare = `<section class="mx mx-sec" id="compare"><div class="wrap">
${head("Compare before you choose", 'How we compare with <span class="hl">HelloRache and Portiva</span>', "Based on what each company publishes on its own website.")}
<div class="gw-tbl-wrap" tabindex="0" role="region" aria-label="Comparison table, scrolls sideways on small screens">
<table class="gw-tbl va-tbl"><thead><tr><th scope="col">What matters</th><th scope="col" class="gw-us">Medical Office Force</th><th scope="col">HelloRache</th><th scope="col">Portiva</th></tr></thead>
<tbody>${CMP.map(([k, us, ...o]) => `<tr><th scope="row">${esc(k)}</th><td class="gw-us">${ic("check")}<span>${esc(us)}</span></td>${o.map((t) => `<td>${esc(t)}</td>`).join("")}</tr>`).join("")}</tbody></table>
</div>
<p class="gw-src">Based on each company's public web pages, checked December 2026. Monthly cost is the hourly rate × 40 hours × 52 weeks ÷ 12. Prices change, so ask each company for a written quote. Sources: <a href="https://www.hellorache.com/" target="_blank" rel="noopener nofollow">HelloRache home page</a>, <a href="https://hellorache.com/?p=5898" target="_blank" rel="noopener nofollow">HelloRache FAQ</a>, <a href="https://portiva.com/medical-virtual-assistant" target="_blank" rel="noopener nofollow">Portiva medical virtual assistant page</a>. HelloRache and Portiva are trademarks of their owners. We are not connected with them.</p>
</div></section>`;

/* ---------- HIPAA and BAA ---------- */
const SEC = [
  ["file-text", "BAA before day one", "We sign a HIPAA Business Associate Agreement with your practice before your assistant sees any patient information."],
  ["award", "HIPAA training", "Every assistant completes HIPAA training before starting, and again every year."],
  ["badge-check", "Background checks", "Background checks and signed confidentiality agreements for every assistant."],
  ["lock", "Their own login", "Each assistant uses their own login in your systems. No shared passwords."],
  ["eye", "Minimum necessary access", "Access to only what the work needs. Patient files are never saved to personal devices."],
  ["shield-check", "Fast response", "Security incidents reported to you within 24 hours. Access removed the same day an assistant leaves."],
];
const security = `<section class="mx mx-band" id="security"><div class="wrap">
${head("HIPAA and BAA", 'Your patients\' information <span class="hl">stays protected</span>', "Your assistant sees only what the work needs, and every step follows HIPAA practices.")}
<div class="mx-feat va-sec">${SEC.map(([i, t, d]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- FAQ ---------- */
const FAQ = [
  ["Do you sign a BAA?", "Yes. We sign a HIPAA Business Associate Agreement with your practice before your assistant sees any patient information. You can have a copy to review with your lawyer first."],
  ["What is the difference between full time and part time?", "Full time is 40 hours a week at $9 an hour. Part time is $12 an hour, with a minimum of 4 hours a day or 20 hours a week. You can switch between them as your needs change."],
  ["Will the assistant give medical advice?", "No. Clinical questions go to your staff, and callers with an emergency are told to hang up and dial 911."],
  ["How do prior authorizations work?", "Your assistant gathers the notes the payer needs, submits the request, follows up and tells you the result. Your provider makes every medical decision."],
  ["Which systems can they use?", "Most major EMRs, practice systems and phone systems, each with their own login. Your assistant is trained on your system before starting."],
  ["What hours will they work?", "The schedule you choose, in your time zone."],
  ["What if it is not a good fit?", "Tell us. We will fix the problem or match you with a new assistant at no extra cost."],
  ["Who covers sick days and vacation?", "We plan backup cover with you on your planning call, so the work keeps moving."],
  ["Can I get a biller or coder instead?", "Yes. We also provide trained remote medical billing specialists, coders, appointment schedulers and data entry staff. Tell us what you need on the planning call."],
  ["How do I end the service?", "Give 30 days' written notice by email. Access is removed, and patient information is returned or destroyed as the BAA requires."],
];
const faq = `<section class="mx mx-sec" id="faq-va"><div class="wrap mx-faq-wrap">
${head("Questions", 'Frequently asked <span class="hl">questions</span>')}
<div class="mx-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
</div></section>`;

const finalBand = `<section class="hp-final">
<div class="wrap"><div class="hp-final-band">
<div><h2>Get a trained assistant on your team.</h2><p>The planning call is free, with no obligation. Your assistant can be trained and working in about 2 weeks.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="#book">Request my assistant</a><a class="hp-final-call" href="${MAIN.href}">${ic("phone")}<span>Or call ${MAIN.text}</span></a><a class="hp-final-call" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("stethoscope")}<span>Or book 15 minutes with Dr. Agrawal</span></a></div>
</div>
<p class="hp-final-legal">The sample day and calculator use example numbers. Information about other companies comes from their public websites, checked December 2026, and may change. Virtual assistants do not provide medical advice or clinical services.</p>
</div>
</section>`;

const html = `<div class="hp-page hp-ai hp-rcm hp-growth hp-va">\n${[hero, subnav, pain, tasks, how, calc, pricing, compare, security, faq, book, finalBand].join("\n")}\n</div>`;
fs.writeFileSync(path.join(root, "content", "va-v2.html"), html);
console.log(`va-v2: ${html.length} characters`);

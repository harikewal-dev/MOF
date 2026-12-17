// Builds content/ai-voice-v2.html: the AI Receptionist page, rebuilt from the AI Receptionist landing page
// in the site theme (royal blue, bright medical teal, Inter Tight headings). Loaded into the draft copy
// /ai-voice-agent-for-healthcare-copy/ only.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const v2 = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8").split(/(?=<section)/);
let book = v2.find((s) => /^<section id="book"/.test(s)).trim();
book = book
  .replace('<span class="eyebrow">Free consultation</span><h2>Tell us what you need. <span class="hl">Pick a time.</span></h2><p class="lead">Two quick steps. A specialist confirms within one business hour.</p>',
    '<span class="eyebrow">Start your free trial</span><h2>Create your <span class="hl">AI receptionist</span></h2><p class="lead">Tell us about your practice and pick a time for your setup call. Nothing to pay today.</p>')
  .replace('<option value="ai-receptionist">', '<option value="ai-receptionist" selected>')
  .replace('<div class="center" style="margin-bottom:28px">', '<div class="hp-head" style="margin-bottom:28px">')
  .replace("Billing package you're curious about (medical billing only)", "Plan you're interested in")
  .replace('<option value="basic">Basic, 2.5% of collections</option>', '<option value="standalone">Standalone, $250 a month</option>')
  .replace('<option value="enhanced">Enhanced, 4% of collections</option>', '<option value="calendar">Google Calendar, $349 a month</option>')
  .replace('<option value="comprehensive">Comprehensive, 6% of collections</option>', '<option value="emr">EMR integrated, $499 a month</option>');

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const money = (n) => "$" + n.toLocaleString("en-US");
const B = "https://kgefclptnan8whlc.public.blob.vercel-storage.com/uploads/";
const IMG = {
  ruhnke: B + "testimonials/michelle-ruhnke-np-pN4Fpv43KsUWxQE2h0u2GjHUHjhAC3.jpg",
  ng: B + "testimonials/federico-ng-md-jd-rph-qOL0Ck9PDsurn7nGkRXCVkUDzL0Ztt.png",
  cooley: B + "testimonials/dr-melissa-cooley-dnp-fnp-c-0VzcPP77AiWaFlPg1RJ0GosbBq5GfI.png",
  peller: B + "testimonials/dr-alicia-sue-peller-md-ahz7RRHnUCQSazDUWsFa5gdIfxHrxP.jpg",
  phone: B + "1796797369368--elderly-person-calling-doctor-videoconference-attend-consultation-using-mobile-phone-telemedicine-telehea-1024x576.webp",
  nurse: B + "1796797365238-wp-patient-checking-scaled.webp",
  team: B + "1796797364305-wp-lack-of-support.jpg",
  onc: B + "1796777205892-wp-onc-certhit_horizontal-logo.jpg",
};
const DEMO = { text: "706-813-3552", href: "tel:+1-706-813-3552" };
const MAIN = { text: "877-581-8810", href: "tel:+1-877-581-8810" };
const PRICE = { perMinute: 0.35, perText: 0.08, annual: 1500 };
const PLANS = [
  { id: "standalone", name: "Standalone", price: 250, forWho: "Practices that want to go live this week, with no software to connect.",
    items: ["24/7 AI answering for all incoming calls", "Text and call appointment confirmations", "No-show recovery by text and call", "Google review requests after visits", "Call summaries and transcripts", "Daily list for staff to copy into your system", "Email and phone support"] },
  { id: "calendar", name: "Google Calendar", price: 349, popular: true, forWho: "Practices that keep their schedule in Google Calendar.",
    items: ["Everything in Standalone", "Books, moves and cancels visits in Google Calendar", "Checks for conflicts before every booking", "Confirmations and no-shows update the calendar", "Priority support"] },
  { id: "emr", name: "EMR Integrated", price: 499, forWho: "Practices that want the AI working inside their EMR schedule.",
    items: ["Everything in Google Calendar", "Connects to your EMR or practice system", "Sees real openings and books in the EMR", "No copying by staff", "Dedicated onboarding manager"] },
];

/* ---------- Hero ---------- */
const hero = `<section class="mx mx-hero hp-hero2 rf-hero">
<div class="wrap mx-hero-grid">
<div class="mx-hero-text">
<p class="mx-kick">AI Receptionist for medical practices</p>
<h1>Every call answered. Every visit confirmed. <span class="hl">A calm front desk.</span></h1>
<p class="mx-lead">Your AI receptionist picks up every call, 24 hours a day, books visits, confirms them by text and phone call, wins back no-shows and asks happy patients for a Google review. All of it runs on its own.</p>
<ul class="mx-ticks">
<li>${ic("check")}<span>Works on its own, with Google Calendar, or with your EMR</span></li>
<li>${ic("check")}<span>Keep your phone number. No setup fee.</span></li>
<li>${ic("check")}<span>30 days free, starting the day your line is forwarded</span></li>
</ul>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Start my 30-day free trial</a><a class="mx-btn mx-big mx-out" href="#pricing">See pricing</a></div>
<div class="mx-callbox"><span class="mx-callbox-ic rf-ring">${ic("phone")}</span><div><p>Call now and talk to the AI receptionist yourself:</p><a href="${DEMO.href}" data-track="demo_line">${DEMO.text}</a></div></div>
</div>
<div class="rf-scene" data-livecall role="img" aria-label="Example of the AI receptionist booking a visit: the caller asks for a visit this week, the AI books Thursday at 10 AM and texts a confirmation">
<div class="rf-top"><span class="mx-live"><span class="mx-dot"></span>Live call, 6:42 PM</span><small>Example call</small></div>
<p class="rf-bub rf-pt" data-step="1"><small>Caller</small>Hi, I need to see the doctor about my back. Do you have anything this week?</p>
<p class="rf-typing" data-step="2" data-until="3" aria-hidden="true"><i></i><i></i><i></i></p>
<p class="rf-bub rf-ai" data-step="3"><small>AI Receptionist</small>I can help with that. I have Thursday at 10:00 AM or Friday at 2:30 PM. Which works better?</p>
<p class="rf-bub rf-pt" data-step="4"><small>Caller</small>Thursday at 10, please.</p>
<p class="rf-typing" data-step="5" data-until="6" aria-hidden="true"><i></i><i></i><i></i></p>
<p class="rf-bub rf-ai" data-step="6"><small>AI Receptionist</small>You're booked for Thursday at 10:00 AM. I'll text you a confirmation now.</p>
<div class="rf-row">
<div class="rf-mini"><b>Thursday schedule</b>
<div class="rf-slot"><span>9:00</span><span>Booked</span></div>
<div class="rf-slot rf-new" data-flip="7"><span>10:00</span><span class="rf-flip"><span class="rf-was">Open</span><span class="rf-now">New patient</span></span></div>
<div class="rf-slot"><span>11:00</span><span>Open</span></div>
</div>
<div class="rf-mini"><b>Text sent to caller</b><div class="rf-sms" data-step="8">Your visit is Thu at 10:00 AM. Reply C to confirm or R to reschedule.</div></div>
</div>
</div>
</div>
</section>`;

const subnav = `<nav class="mx mx-subnav" aria-label="On this page"><div class="wrap mx-subnav-in">
<a href="#how">How it works</a><a href="#features">Features</a><a href="#setup">Setup options</a><a href="#roi">ROI calculator</a><a href="#pricing">Pricing</a><a href="#faq-ai">FAQ</a>
<span class="mx-subnav-cta"><a class="mx-call" href="${DEMO.href}" data-track="demo_line">${ic("phone")}<span>Call the AI</span></a><a class="mx-btn mx-sm" href="#book">Start free trial</a></span>
</div></nav>`;

const HIPAA_LOGO = B + "files/hipaa-compliant-logo-yXbKy6ejqB51zWqUpypYceHk3hvgWw.svg";
const trust = `<section class="hp-comply" aria-label="Compliance">
<div class="wrap"><ul>
<li class="hp-mark hp-mark-hipaa"><span class="hp-logo-crop"><img src="${HIPAA_LOGO}" alt="HIPAA compliant" width="600" height="450" loading="lazy"></span></li>
<li class="hp-mark"><span class="hp-mark-ic">${ic("file-text")}</span><span><b>BAA</b><small>Signed with every practice</small></span></li>
<li class="hp-mark hp-mark-onc"><img src="${IMG.onc}" alt="ONC Certified Health IT" width="807" height="190" loading="lazy"></li>
</ul></div>
</section>`;

/* ---------- Why practices switch ---------- */
const PAIN = [
  ["phone-missed", "Missed and after-hours calls", "A new patient who reaches voicemail at lunch or after 5 PM often calls the next practice on the list instead."],
  ["calendar", "No-shows and empty slots", "A missed visit is lost income, and the staff rarely have time to call every patient back to rebook."],
  ["award", "Too few Google reviews", "Happy patients rarely leave a review unless someone asks them. Fewer reviews means fewer new patients find you."],
];
const why = `<section class="mx mx-band" id="why"><div class="wrap">
<div class="mx-head"><p class="mx-kick">Why practices switch</p><h2>The phone is where <span class="hl">patients are lost</span></h2><p class="mx-lead">Most practices lose patients in three quiet ways. None of them show up on a report, but all of them cost money every week.</p></div>
<div class="mx-pain rf-pain">${PAIN.map(([i, t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- How it works ---------- */
const FLOW = [
  ["Any time", "phone", "Answers the call", "Picks up on the first ring, day or night, books or moves the visit, and takes messages."],
  ["2 days before", "message", "Confirms by text", "Sends a reminder text. The patient replies to confirm or reschedule."],
  ["1 day before", "phone", "Confirms by call", "If there is no reply, the AI calls the patient to confirm the visit."],
  ["Missed visit", "repeat", "Wins back no-shows", "Texts and calls the patient to rebook, so the slot is not lost for good."],
  ["After the visit", "award", "Asks for a review", "Texts a thank-you with your Google review link, once per visit, never twice."],
];
const how = `<section class="mx mx-sec" id="how"><div class="wrap">
<div class="mx-head"><p class="mx-kick">How it works</p><h2>One patient, <span class="hl">from first call to 5-star review</span></h2><p class="mx-lead">Each step happens automatically. Your staff only steps in when they want to.</p></div>
<ol class="mx-flow">${FLOW.map(([w, i, t, d], n) => `<li><span class="mx-when">${esc(w)}</span><h3>${n + 1}. ${esc(t)}</h3><p>${esc(d)}</p></li>`).join("")}</ol>
<p class="mx-note">Reminder timing is set by you. The times shown are a common starting point.</p>
</div></section>`;

/* ---------- Features ---------- */
const FEAT = [
  ["phone", "Incoming calls, 24/7", "Answers every call in a warm, natural voice. Books, reschedules and cancels visits, answers your office FAQs and takes messages."],
  ["message", "Confirmation by text and call", "Reminder texts and confirmation calls before each visit. Patients confirm or reschedule in seconds."],
  ["repeat", "No-show recovery", "When a patient misses a visit, the AI reaches out by text and call to get them back on the schedule."],
  ["award", "Google review requests", "After each completed visit, patients get a friendly text with a direct link to your Google review page."],
  ["file-text", "Call notes for every call", "Each call comes with a short written summary and transcript, so your staff knows exactly what happened."],
  ["shield-check", "Safe by design", "The AI never gives medical advice. In an emergency it tells the caller to hang up and dial 911, and sends urgent calls to your staff."],
];
const features = `<section class="mx mx-band" id="features"><div class="wrap">
<div class="mx-head"><p class="mx-kick">Features</p><h2>Everything your front desk does on the phone, <span class="hl">done for you</span></h2></div>
<div class="mx-feat">${FEAT.map(([i, t, d]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- Setup options ---------- */
const SETUP = [
  ["Fastest start", "phone", "Standalone", "No software to connect. The AI keeps its own schedule of requests and call notes, and your staff copies them into your system, about 10 minutes a day.", ["Live in days", "Nothing to install", "Works with any practice software"]],
  ["Most popular", "calendar", "Google Calendar", "The AI reads your open times and books, moves and cancels visits right in your Google Calendar, so staff and AI share one schedule.", ["Books directly into your calendar", "Checks for conflicts before booking", "Confirmations update the calendar"]],
  ["Full connection", "plug", "EMR integrated", "The AI connects to your EMR or practice management system to see openings and book visits there. We confirm your EMR's connection on your onboarding call.", ["Schedule lives in your EMR", "No copying by staff", "Timeline depends on your EMR"]],
];
const setup = `<section class="mx mx-sec" id="setup"><div class="wrap">
<div class="mx-head"><p class="mx-kick">Setup options</p><h2>Start simple, <span class="hl">or connect it to your systems</span></h2><p class="mx-lead">Pick the setup that fits your practice today. You can move up later without starting over.</p></div>
<div class="mx-setup">${SETUP.map(([tag, i, t, d, li], n) => `<article${n === 1 ? ' class="mx-pop"' : ""}><span class="mx-tag">${esc(tag)}</span><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p><ul>${li.map((x) => `<li>${ic("check")}<span>${esc(x)}</span></li>`).join("")}</ul></article>`).join("")}</div>
</div></section>`;

/* ---------- Calm front desk ---------- */
const calm = `<section class="mx mx-band" id="calm"><div class="wrap">
<div class="mx-head"><p class="mx-kick">Office efficiency</p><h2>Peace at <span class="hl">the front desk</span></h2><p class="mx-lead">Your team stops juggling ringing phones and gives full attention to the patients standing in front of them.</p></div>
<div class="mx-cmp">
<div class="mx-before"><h3>Without an AI receptionist</h3><ul><li>Phones ring while staff check patients in</li><li>Callers wait on hold or reach voicemail</li><li>Reminder calls pile up at the end of the day</li><li>No-shows are rarely followed up</li><li>Reviews are asked for only when someone remembers</li></ul></div>
<div class="mx-after"><h3>With an AI receptionist</h3><ul><li>${ic("check")}<span>Every call is answered on the first ring</span></li><li>${ic("check")}<span>Visits are booked and confirmed automatically</span></li><li>${ic("check")}<span>Staff get a clear list of what needs their attention</span></li><li>${ic("check")}<span>No-shows get a text and a call to rebook</span></li><li>${ic("check")}<span>Every completed visit gets a review request</span></li></ul></div>
</div>
<div class="mx-wins">
<div>${ic("heart")}<b>Calmer staff</b><span>Fewer interruptions, less stress.</span></div>
<div>${ic("trending-up")}<b>More patients</b><span>After-hours callers get booked, not lost.</span></div>
<div>${ic("languages")}<b>Many languages</b><span>Callers can speak in their own language.</span></div>
<div>${ic("award")}<b>Better reputation</b><span>Steady new Google reviews.</span></div>
</div>
</div></section>`;

/* ---------- ROI calculator (runs from site.js: [data-roi]) ---------- */
const RF = [
  ["calls", "Incoming calls per day", 5, 300, 5, 40, ""],
  ["missed", "Calls missed or sent to voicemail (%)", 0, 50, 1, 20, "Busy times, lunch and after hours."],
  ["book", "Missed callers who would have booked (%)", 0, 100, 5, 30, ""],
  ["value", "Average value of one visit ($)", 50, 1000, 10, 150, ""],
  ["noshow", "No-shows per week", 0, 60, 1, 8, ""],
  ["recover", "No-shows the AI rebooks (%)", 0, 80, 5, 30, ""],
  ["mins", "Average minutes per AI call", 1, 8, 0.5, 2.5, ""],
];
/* Starting results, worked out here with the same formulas as site.js, so the calculator reads correctly
   before the script runs (or where a host site does not run it). */
const ROI0 = (() => {
  const v = Object.fromEntries(RF.map((r) => [r[0], r[5]])), plan = PLANS.find((p) => p.popular).price, days = 22, weeks = 4.33;
  const callsMo = v.calls * days, newBooked = callsMo * (v.missed / 100) * (v.book / 100), recovered = v.noshow * weeks * (v.recover / 100);
  const revCalls = newBooked * v.value, revNs = recovered * v.value, revenue = revCalls + revNs;
  const minutes = callsMo * v.mins, visits = callsMo * 0.5, texts = Math.round(visits * 2 + v.noshow * weeks * 2 + visits * 0.6);
  const cost = plan + minutes * PRICE.perMinute + texts * PRICE.perText, max = Math.max(revenue, cost, 1), net = revenue - cost, pay = Math.ceil(cost / v.value);
  const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const w = (n) => Math.max(1, (n / max) * 100).toFixed(2) + "%";
  return { revenue, cost, x: cost > 0 ? revenue / cost : 0, usd, revCalls, revNs, wCalls: w(revCalls), wNs: w(revNs), wCost: w(cost),
    net: net >= 0 ? "About " + usd(net) + " more each month than it costs." : "At these numbers the cost is " + usd(-net) + " more than the recovered revenue.",
    pay: "It pays for itself after about " + pay + " recovered visit" + (pay === 1 ? "" : "s") + " a month. Estimate: " + Math.round(newBooked) + " new bookings from missed calls and " + Math.round(recovered) + " rebooked no-shows a month." };
})();

const roi = `<section class="mx mx-sec" id="roi"><div class="wrap">
<div class="mx-head"><p class="mx-kick">ROI calculator</p><h2>See what it could return <span class="hl">for your practice</span></h2><p class="mx-lead">Move the sliders to match your practice. The numbers update as you go.</p></div>
<div class="mx-roi" data-roi data-per-minute="${PRICE.perMinute}" data-per-text="${PRICE.perText}">
<div class="mx-roi-in">
${RF.map(([k, l, mn, mx, st, v, h]) => `<div class="mx-field"><label for="roi-${k}">${esc(l)}</label><div class="mx-rng"><input type="range" id="roi-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input type="number" data-n="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}" aria-label="${esc(l)}"></div>${h ? `<small>${esc(h)}</small>` : ""}</div>`).join("\n")}
<div class="mx-field"><label for="roi-plan">Plan used for cost</label><select id="roi-plan" data-plan>${PLANS.map((p) => `<option value="${p.price}"${p.popular ? " selected" : ""}>${esc(p.name)}, ${money(p.price)} a month</option>`).join("")}</select></div>
</div>
<div class="mx-roi-out" aria-live="polite">
<div class="mx-big3"><div><span>Revenue recovered per month</span><strong data-out="rev" data-v="${ROI0.revenue}">${ROI0.usd(ROI0.revenue)}</strong></div><div class="mx-cost"><span>Your monthly cost</span><strong data-out="cost" data-v="${ROI0.cost}">${ROI0.usd(ROI0.cost)}</strong></div><div><span>Return on cost</span><strong data-out="x" data-v="${ROI0.x}">${ROI0.x.toFixed(1)}x</strong></div></div>
<div class="mx-bars">
<div><span>From missed calls</span><i><b data-bar="calls" style="width:${ROI0.wCalls}"></b></i><em data-out="revCalls">${ROI0.usd(ROI0.revCalls)}</em></div>
<div><span>From rebooked no-shows</span><i><b data-bar="ns" style="width:${ROI0.wNs}"></b></i><em data-out="revNs">${ROI0.usd(ROI0.revNs)}</em></div>
<div><span>Total monthly cost</span><i><b class="mx-bar-cost" data-bar="cost" style="width:${ROI0.wCost}"></b></i><em data-out="cost2">${ROI0.usd(ROI0.cost)}</em></div>
</div>
<p class="mx-net" data-out="net">${ROI0.net}</p>
<p class="mx-note" data-out="pay">${ROI0.pay}</p>
<details><summary>Show the math</summary><table data-out="math"></table></details>
<p class="mx-note">Estimates only, based on the numbers you enter. Your results will vary.</p>
<a class="mx-btn" href="#book">Try it free for 30 days</a>
</div>
</div>
</div></section>`;

/* ---------- Pricing ---------- */
const pricing = `<section class="mx mx-band" id="pricing"><div class="wrap">
<div class="mx-head"><p class="mx-kick">Pricing</p><h2>Simple pricing. <span class="hl">First 30 days free.</span></h2><p class="mx-lead">Every plan includes the full AI receptionist: incoming calls, text and call confirmations, no-show recovery and Google review requests. Plans differ by how the AI connects to your schedule.</p></div>
<div class="mx-plans">${PLANS.map((p) => `<article class="mx-plan${p.popular ? " mx-pop" : ""}">
${p.popular ? '<span class="mx-badge">Most popular</span>' : ""}<h3>${esc(p.name)}</h3>
<p class="mx-for">${esc(p.forWho)}</p>
<div class="mx-price">${money(p.price)}<small> a month</small></div>
<p class="mx-note">${p.id === "standalone" ? `or ${money(PRICE.annual)} a year, paid yearly` : "after your free month"}</p>
<div class="mx-usage">Plus usage: <b>$${PRICE.perMinute.toFixed(2)}</b> per AI minute and <b>$${PRICE.perText.toFixed(2)}</b> per text</div>
<ul>${p.items.map((i) => `<li>${ic("check")}<span>${esc(i)}</span></li>`).join("")}</ul>
<a class="mx-btn${p.popular ? "" : " mx-out"}" href="#book">Start free with ${esc(p.name)}</a>
</article>`).join("\n")}</div>
<div class="mx-pfoot"><div><b>No setup fee</b>We build and test your agent with you.</div><div><b>30 days free</b>Starts the day your line is forwarded.</div><div><b>Keep your number</b>Simple call forwarding.</div><div><b>Cancel the trial any time</b>After the contract is signed, 30 days' written notice.</div></div>
</div></section>`;

/* ---------- Stories ---------- */
const STORIES = [
  [IMG.ruhnke, "Michelle Ruhnke, NP", "My Health Family Practice", "Their attention to detail and clear communication allow us to spend more time focused on our patients."],
  [IMG.peller, "Dr. Alicia Sue Peller, MD", "Pediatrician and adolescent medicine specialist", "They seamlessly augment our care, and we enthusiastically endorse their services to other doctors."],
  [IMG.cooley, "Dr. Melissa Cooley, DNP, FNP-C", "Family nurse practitioner", "Their team is responsive, easy to work with, and keeps us informed."],
  [IMG.ng, "Federico Ng, MD, JD, RPh", "Physician and MOF partner", "Glad to be part of the MOF family."],
];
const stories = `<section class="mx mx-stories" id="stories"><div class="wrap">
<div class="mx-head"><h2>Clinicians who trust <span class="hl">Medical Office Force</span></h2></div>
<div class="mx-story-grid">${STORIES.map(([img, n, r, q]) => `<figure class="mx-story"><img src="${img}" alt="${esc(n)}" width="96" height="96" loading="lazy"><blockquote>“${esc(q)}”</blockquote><figcaption><b>${esc(n)}</b><span>${esc(r)}</span></figcaption></figure>`).join("")}</div>
</div></section>`;

/* ---------- After you sign up ---------- */
const JOURNEY = [
  ["Today", "Create your agent", "Tell us about your practice below. It takes about 5 minutes. No charge today."],
  ["Within 1 business day", "Setup call", "We review your agent with you, connect your calendar or EMR, and test it together."],
  ["Days 1 to 30", "Free trial", "Forward your line and watch the calls, bookings and reviews come in. On day 25 you get an ROI scorecard."],
  ["Day 31", "Service agreement", "Your plan starts under the service agreement and BAA. Billing begins on the payment method you chose."],
];
const journey = `<section class="mx mx-how" id="journey"><div class="wrap">
<div class="mx-head"><p class="mx-kick">What happens after you sign up</p><h2>From sign-up to contract, <span class="hl">step by step</span></h2></div>
<ol class="mx-journey">${JOURNEY.map(([w, t, d]) => `<li><span>${esc(w)}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol>
</div></section>`;

/* ---------- FAQ ---------- */
const FAQ = [
  ["How does the 30-day free trial work?", "We build and test your agent with you at no cost. Your 30 days start the day your phone line is forwarded to the AI. You can cancel any time during the free trial and pay nothing."],
  ["What happens after the trial?", "On day 31 your plan starts under our service agreement and Business Associate Agreement (BAA), which you sign before go-live. Billing starts on the card or bank account you added. Once the agreement is signed, either side can end the service with 30 days' written notice."],
  ["What does usage cost?", "Every plan includes the monthly fee plus $0.35 per minute the AI is on the phone and $0.08 per text. Use the ROI calculator above to see a full monthly estimate for your practice."],
  ["Do we need to change our phone number?", "No. You keep your number and forward calls to the AI, either all calls or only after-hours and overflow calls."],
  ["Do we need Google Calendar or an EMR?", "No. The Standalone plan needs no software at all. If you use Google Calendar, the AI can book straight into it. If you want EMR scheduling, we confirm the connection for your EMR on your setup call."],
  ["Does the AI give medical advice?", "No. It never gives medical advice, triage or diagnosis. If a caller has an emergency, it tells them to hang up and dial 911, and urgent calls go to your staff."],
  ["How do confirmations, no-shows and reviews work?", "Before each visit the AI texts the patient, then calls if there is no reply. If a patient misses a visit, it texts and calls to rebook. After a completed visit, it sends one thank-you text with your Google review link."],
  ["Is patient information protected?", "We sign a Business Associate Agreement (BAA) with every practice. Reminder texts are kept generic and do not include medical details."],
  ["Which payment methods can we use?", "Credit or debit card, or a bank account by ACH. You add it during setup and are not charged until day 31."],
];
const faq = `<section class="mx mx-sec" id="faq-ai"><div class="wrap mx-faq-wrap">
<div class="mx-head"><p class="mx-kick">Questions</p><h2>Frequently asked <span class="hl">questions</span></h2></div>
<div class="mx-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
</div></section>`;

const final = `<section class="hp-final">
<div class="wrap"><div class="hp-final-band">
<div><h2>Hear it for yourself.</h2><p>Call the AI receptionist right now. Ask a question, or book a pretend visit. Then start your 30-day free trial.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="#book">Start my 30-day free trial</a><a class="hp-final-call" href="${DEMO.href}" data-track="demo_line">${ic("mic")}<span>Or test our AI: ${DEMO.text}</span></a><a class="hp-final-call" href="${MAIN.href}">${ic("phone")}<span>Or call our team at ${MAIN.text}</span></a></div>
</div>
<p class="hp-final-legal">The AI receptionist does not provide medical advice, triage or diagnosis. In an emergency, callers are told to hang up and dial 911. A Business Associate Agreement (BAA) comes with every service agreement.</p></div>
</section>`;

const html = `<div class="hp-page hp-ai">\n${[hero, subnav, why, how, features, setup, calm, roi, pricing, journey, book, faq, final].join("\n")}\n</div>`;
fs.writeFileSync(path.join(root, "content", "ai-voice-v2.html"), html);
console.log(`ai-voice-v2: ${html.length} characters`);

// Builds content/growth-v2.html: the Practice Growth (digital marketing) page, rebuilt from the reference
// page (mof-practice-growth.vercel.app) in the site theme. Loaded into the draft copy
// /digital-marketing-solutions-copy/ only; the live /digital-marketing-solutions/ page is untouched.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const v2 = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8").split(/(?=<section)/);
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error("booking form changed, missing: " + a.slice(0, 60)); return s.replace(a, b); };
let book = v2.find((s) => /^<section id="book"/.test(s)).trim().replace(/<\/div>\s*$/, "");
book = swap(book, '<span class="eyebrow">Free consultation</span><h2>Tell us what you need. <span class="hl">Pick a time.</span></h2><p class="lead">Two quick steps. A specialist confirms within one business hour.</p>',
  '<span class="eyebrow">Free visibility check</span><h2>See what patients see <span class="hl">when they search for you</span></h2><p class="lead">Tell us about your practice and pick a time. We check your website, Google profile, reviews and directory listings, then walk you through what we find.</p>');
book = swap(book, '<option value="marketing">Digital marketing</option>', '<option value="marketing" selected>Digital marketing</option>');
book = swap(book, '<option value="standard">Standard AI, 4.5% of collections</option>', '<option value="growth">Growth, $400 a month</option>');
book = swap(book, '<option value="velocity">Velocity AI, 5.0% of collections</option>', '<option value="premium">Premium, $800 a month</option>');
book = swap(book, '<option value="enterprise">Complete Enterprise AI, 7.5% of collections</option>', '<option value="ads">Ads management (quote)</option>');
book = swap(book, "<h3>What you'll get in 30 minutes</h3><ul class=\"checklist\"><li>A short review of your practice: billing, phones, staffing and patient programs</li><li>Live demos of the services you picked (AI receptionist, ARIA billing, care management)</li><li>Clear pricing for each service</li><li>A start-up plan with dates, so nothing falls through the cracks</li><li>Answers from a physician-led team, not a script</li></ul>",
  "<h3>What your free check covers</h3><ul class=\"checklist\"><li>Your website on a phone, the way patients see it</li><li>Your Google profile: hours, photos, posts and map position</li><li>Your reviews compared with practices near you</li><li>Your name, address and phone across directories</li><li>A short call with a plan, no obligation</li></ul>");
book = swap(book, '<label for="h-plan">Billing plan you\'re curious about (revenue cycle only)</label>', '<label for="h-plan">Plan you\'re interested in</label>');
if (book.split("<section").length !== 2) throw new Error("booking section not isolated");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const DR_CAL = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2nsAaD5pKUgEy1NWtXE4SFl8Q6Z7rA6yVfoymYFplzltzFVXysHcfXohQ7HH3X-23XlsJEoMQX";
const MAIN = { text: "877-581-8810", href: "tel:+1-877-581-8810" };
const head = (kick, h2, lead) => `<div class="mx-head"><p class="mx-kick">${kick}</p><h2>${h2}</h2>${lead ? `<p class="mx-lead">${lead}</p>` : ""}</div>`;
const li = (t) => `<li>${ic("check")}<span>${esc(t)}</span></li>`;
const stars = '<span class="gw-stars" aria-hidden="true">★★★★★</span>';

/* ---------- Hero: the offer, and a monthly growth report that fills in ---------- */
const hero = `<section class="mx mx-hero hp-hero2 rf-hero">
<div class="wrap mx-hero-grid">
<div class="mx-hero-text">
<p class="mx-kick">For solo and small medical practices</p>
<h1>Get found. Get booked. <span class="hl rc-h1-2">Grow your practice.</span></h1>
<p class="mx-lead">A professional website, online new-patient booking, your Google profile and Google reviews, all managed for you for one low monthly price. Patients within 60 miles find you, trust you and book.</p>
<ul class="mx-ticks">
<li>${ic("check")}<span>$400 a month per location, website build included. No setup fee.</span></li>
<li>${ic("check")}<span>New patients book online, day or night, from your website and Google</span></li>
<li>${ic("check")}<span>You own your website, domain and Google profile. Always.</span></li>
</ul>
<div class="mx-row"><a class="mx-btn mx-big" href="#book">Get my free visibility check</a><a class="mx-btn mx-big mx-out" href="#pricing">See pricing</a></div>
<div class="mx-callbox"><span class="mx-callbox-ic rf-ring">${ic("phone")}</span><div><p>Rather talk to a person? Call Medical Office Force:</p><a href="${MAIN.href}">${MAIN.text}</a></div></div>
</div>
<div class="rf-scene rs-snap gw-report" data-livecall role="img" aria-label="Sample monthly growth report with demo numbers for Sunrise Family Practice: Google rating 4.8 from 62 reviews, 25 new reviews, 1,240 website visits, 31 online booking requests with 18 new patients, and 86 calls from Google, up from 40.">
<div class="rf-top"><b class="rs-title">Your monthly growth report</b><small>Sample, demo numbers</small></div>
<div class="gw-prac" data-step="1"><span class="gw-av" aria-hidden="true">SP</span><div><b>Sunrise Family Practice</b><small>Family doctor · Open today 8 AM to 5 PM</small></div><div class="gw-rate"><strong>4.8</strong>${stars}<small>62 Google reviews</small></div></div>
<div class="rs-grid">
<div class="rs-stat rs-ok" data-step="2"><span>New Google reviews</span><strong>+25</strong><small>was 37, now 62</small></div>
<div class="rs-stat rs-ok" data-step="3"><span>Website visits</span><strong>1,240</strong><small>up 3 times</small></div>
<div class="rs-stat rs-ok" data-step="4"><span>Online booking requests</span><strong>31</strong><small>18 new patients</small></div>
<div class="rs-stat rs-ok" data-step="5"><span>Calls from Google</span><strong>86</strong><small>up from 40</small></div>
</div>
<div class="gw-review" data-step="6"><div>${stars}<b>New review</b></div><p>“Booked online at night and was seen the next day. Very caring doctor.”</p><small>${ic("check")}Reply posted by your team the same day</small></div>
</div>
</div>
</section>`;

const subnav = `<nav class="mx mx-subnav" aria-label="On this page"><div class="wrap mx-subnav-in">
<a href="#why">Why it matters</a><a href="#get">What you get</a><a href="#demo">Online booking</a><a href="#reach">60-mile reach</a><a href="#calc">Calculator</a><a href="#compare">Compare</a><a href="#pricing">Pricing</a><a href="#faq-growth">FAQ</a>
<span class="mx-subnav-cta"><a class="mx-call" href="${MAIN.href}">${ic("phone")}<span>${MAIN.text}</span></a><a class="mx-btn mx-sm" href="#book">Free check</a></span>
</div></nav>`;

/* ---------- Why new patients choose someone else ---------- */
const WHY = [
  ["No website, or an old one", "No website means no trust. An old site that is hard to read on a phone sends patients away."],
  ["Google profile not managed", "Wrong hours, old photos or no posts. Your Google profile is often the first thing patients see."],
  ["Few or old reviews", "Happy patients rarely leave reviews unless someone asks them. A few old reviews look like a closed practice."],
  ["No way to book online", "Patients searching at night cannot call. Without online booking they book with a practice that has it."],
];
const why = `<section class="mx mx-band" id="why"><div class="wrap">
${head("Why new patients choose someone else", 'Great doctors are often <span class="hl">invisible online</span>', "Most new patients search on their phone before they call. If they cannot find you, see good reviews, or book easily, they pick the next practice on the list.")}
<div class="mx-pain rf-pain rc-leaks">${WHY.map(([t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- How it works ---------- */
const STEPS = [
  ["Free, no obligation", "Free visibility check", "We search for your practice the way a patient would and show you what they see today."],
  ["We write it, you approve it", "We build your website", "Mobile-friendly pages for your services, your doctor and your location, with online booking on every page."],
  ["Same details everywhere", "We fix Google and listings", "We claim and update your Google profile and make your name, address and phone match everywhere."],
  ["Every month", "Reviews and monthly report", "After visits we text patients a link to review you. Each month you get one simple report."],
];
const how = `<section class="mx mx-sec" id="how"><div class="wrap">
${head("How it works", 'Four simple steps. <span class="hl">We do the work.</span>')}
<ol class="mx-journey rc-steps">${STEPS.map(([w, t, d]) => `<li><span>${esc(w)}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol>
<p class="rc-cta"><a class="mx-btn mx-big rc-try" href="#book">Start with step 1 now</a></p>
</div></section>`;

/* ---------- What you get ---------- */
const GET = [
  ["browser", "Practice website", "Built, hosted, secured and kept up to date. Large, easy-to-read pages that work on phones, tablets and computers."],
  ["calendar", "Online booking", "An appointment calendar for new patients on your website and Google profile. You confirm every request."],
  ["map-pin", "Google Business Profile", "Correct hours, photos, services and regular posts, so you show up on Google Maps and Search."],
  ["star", "Google reviews", "Text message review requests after visits. Every patient is asked the same way. Honest reviews only."],
  ["file-text", "Directory listings", "Your name, address, phone and website kept the same across directories, and linked back to your website."],
  ["search", "Local search (SEO)", "On-site and technical search work so patients searching nearby find your services."],
  ["video", "Social posts and video", "4 Facebook and Instagram posts a month and 1 long video a month that introduces your practice."],
  ["chart", "Monthly report", "Google rating and reviews, website visits, calls, booking requests and search positions, in plain words."],
];
const get = `<section class="mx mx-band" id="get"><div class="wrap">
${head("What you get", 'Everything a practice needs <span class="hl">to be found online</span>', "One team, one monthly price. No separate website company, review app and marketing agency.")}
<div class="mx-feat gw-get">${GET.map(([i, t, d]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- Real example ---------- */
const example = `<section class="mx mx-sec" id="example"><div class="wrap gw-ex">
<div>
<p class="mx-kick">Real example</p>
<h2>Airport Primary Care, <span class="hl">Atlanta</span></h2>
<p class="mx-lead">A solo family medicine practice. Medical Office Force built their new website and appointment requests, and manages their online presence.</p>
<ul class="gw-list">${["A clear page for each service, from check-ups to immigration physicals", "“Request an appointment” on every page, plus tap-to-call", "A care finder so patients can search for what they need", "Nearby towns named: East Point, Hapeville, College Park"].map(li).join("")}</ul>
<a class="mx-btn mx-out" href="https://www.airportprimarycare.com" target="_blank" rel="noopener">See the live website<span class="sr-only"> (opens in a new tab)</span></a>
</div>
<a class="gw-browser" href="https://www.airportprimarycare.com" target="_blank" rel="noopener" aria-label="Airport Primary Care website, opens in a new tab">
<span class="gw-bar"><i></i><i></i><i></i><em>www.airportprimarycare.com</em></span>
<span class="gw-site">
<b>Quality primary care in East Point, GA</b>
<span>Family medicine for adults and children. English, Spanish and Gujarati.</span>
<span class="gw-site-btn">Request an appointment</span>
<span class="gw-tags">${["Check-ups", "Chronic care", "Immigration physicals", "Weight loss", "Rapid tests", "Preventive care"].map((t) => `<i>${t}</i>`).join("")}</span>
</span>
</a>
</div></section>`;

/* ---------- Try it: booking demo (site.js [data-bookdemo]) ---------- */
const REASONS = ["New patient check-up", "Sick visit", "Physical or vaccines", "Chronic care (diabetes, blood pressure)"];
const TIMES = ["8:30 AM", "10:00 AM", "11:30 AM", "2:00 PM", "3:30 PM"];
const demo = `<section class="mx mx-band" id="demo"><div class="wrap gw-demo-grid">
<div>
${head("Try it yourself", 'What a new patient sees <span class="hl">when they book</span>', "This is a working demo of the booking calendar we put on your website and Google profile. Try it. Nothing is sent.")}
<ul class="gw-list">${["3 taps to request a visit, on any phone", "Your office gets the request and confirms by phone or text", "You choose the days and times you offer new patients"].map(li).join("")}</ul>
</div>
<div class="gw-phone" data-bookdemo data-times="${TIMES.join("|")}">
<div class="gw-phone-top"><span class="gw-av" aria-hidden="true">SP</span><div><b>Sunrise Family Practice</b><small>Request an appointment</small></div></div>
<p class="gw-stepno" aria-live="polite">Step <b data-bd-n>1</b> of 3</p>
<div class="gw-pane is-on" data-bd="1"><h3>What is the visit for?</h3><div class="gw-opts">${REASONS.map((r) => `<button type="button" data-reason="${esc(r)}">${esc(r)}</button>`).join("")}</div></div>
<div class="gw-pane" data-bd="2"><h3>Pick a day and time</h3><div class="gw-days" data-bd-days></div><div class="gw-times" data-bd-times></div><button type="button" class="gw-back" data-bd-back="1">Back</button></div>
<div class="gw-pane" data-bd="3"><h3>Send your request</h3><dl class="gw-sum"><div><dt>Visit</dt><dd data-bd-reason></dd></div><div><dt>When</dt><dd data-bd-when></dd></div></dl><button type="button" class="mx-btn gw-send" data-bd-send>Request this time</button><button type="button" class="gw-back" data-bd-back="2">Back</button></div>
<div class="gw-pane" data-bd="4"><span class="gw-done-ic">${ic("check")}</span><h3>Request received</h3><p>The office will call or text you to confirm. This is a demo, so nothing was sent.</p><button type="button" class="gw-back" data-bd-back="1">Try again</button></div>
</div>
</div></section>`;

/* ---------- 60-mile reach (site.js [data-reach]) ---------- */
const REACH = {
  15: [["Google Maps", "Your Google profile complete and active, so you show on the map near you."], ["Your website", "Your town and street named on your website, with directions."], ["Reviews", "Fresh reviews every month, which helps you show higher nearby."]],
  30: [["Nearby towns", "Your service area on Google set to the towns around you."], ["Directories", "The same name, address and phone on every directory, linked to your website."], ["Social posts", "Posts that mention the community and local events."]],
  60: [["Town pages", "A page on your website for each larger town within 60 miles (Premium)."], ["More listings", "10 new directory listings a month (Premium)."], ["Ads, if you want them", "Google and Facebook ads shown only within 60 miles. Ad spend paid directly to Google or Meta."]],
};
const reach = `<section class="mx mx-sec" id="reach"><div class="wrap gw-reach" data-reach="60">
<div>
${head("Your 60-mile reach", 'Be visible to patients <span class="hl">up to 60 miles away</span>', "Patients drive farther for a doctor they trust, especially in rural areas. We help you show up in the towns around you, not only on your own street.")}
<p class="gw-tap">Tap a distance to see how we reach it:</p>
<div class="gw-miles" role="group" aria-label="Distance">${[15, 30, 60].map((m) => `<button type="button" data-mi="${m}" aria-pressed="${m === 60}">${m} miles</button>`).join("")}</div>
<ul class="gw-reach-list">${Object.entries(REACH).map(([m, items]) => items.map(([t, d]) => `<li data-ring="${m}">${ic("check")}<span><b>${esc(t)}.</b> ${esc(d)}</span></li>`).join("")).join("")}</ul>
</div>
<div class="gw-map" aria-hidden="true">
<span class="gw-ring" data-ring="60"><em>60 mi</em></span><span class="gw-ring" data-ring="30"><em>30 mi</em></span><span class="gw-ring" data-ring="15"><em>15 mi</em></span>
<span class="gw-pin">${ic("map-pin")}<b>Your practice</b></span>
</div>
</div></section>`;

/* ---------- Calculator (site.js [data-growcalc]) ---------- */
const CF = [["new", "Extra new patients each month", 1, 40, 1, 6, ""], ["visits", "Visits per patient in a year", 1, 12, 1, 4, ""], ["pay", "Average payment per visit ($)", 40, 400, 5, 110, "What insurance and the patient pay together, on average."]];
const G0 = (() => {
  const v = Object.fromEntries(CF.map((r) => [r[0], r[5]])), price = 400, per = v.visits * v.pay, rev = v.new * 12 * per, cost = price * 12, max = Math.max(rev, cost, 1), need = Math.max(1, Math.ceil(price / per));
  return { rev, cost, roi: cost ? rev / cost : 0, wRev: ((rev / max) * 100).toFixed(2) + "%", wCost: ((cost / max) * 100).toFixed(2) + "%", pays: "About " + need + " new patient" + (need === 1 ? "" : "s") + " a month pays for the Growth plan." };
})();
const usd0 = (n) => "$" + Math.round(n).toLocaleString("en-US");
const calc = `<section class="mx mx-band" id="calc"><div class="wrap">
${head("Is it worth it?", 'New-patient <span class="hl">value calculator</span>', "Move the sliders to match your practice. The numbers start with example values. This is an estimate, not a promise of results.")}
<div class="mx-roi rc-calc" data-growcalc>
<div class="mx-roi-in">
${CF.map(([k, l, mn, mx, st, v, h]) => `<div class="mx-field"><label for="gc-${k}">${esc(l)}</label><div class="mx-rng"><input type="range" id="gc-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}"><input type="number" data-n="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}" aria-label="${esc(l)}"></div>${h ? `<small>${esc(h)}</small>` : ""}</div>`).join("\n")}
<fieldset class="gw-plan"><legend>Plan</legend><label><input type="radio" name="gc-plan" value="400" checked><span>Growth, $400</span></label><label><input type="radio" name="gc-plan" value="800"><span>Premium, $800</span></label></fieldset>
</div>
<div class="mx-roi-out" aria-live="polite">
<div class="mx-big3"><div><span>New-patient revenue, per year</span><strong data-out="rev" data-v="${G0.rev}">${usd0(G0.rev)}</strong></div><div class="mx-cost"><span>Plan cost, per year</span><strong data-out="cost" data-v="${G0.cost}">${usd0(G0.cost)}</strong></div><div><span>Return on each $1</span><strong data-out="roi" data-v="${G0.roi}">$${G0.roi.toFixed(2)}</strong></div></div>
<div class="mx-bars"><div><span>New-patient revenue</span><i><b data-bar="rev" style="width:${G0.wRev}"></b></i><em data-out="rev2">${usd0(G0.rev)}</em></div><div><span>Plan cost</span><i><b class="mx-bar-cost" data-bar="cost" style="width:${G0.wCost}"></b></i><em data-out="cost2">${usd0(G0.cost)}</em></div></div>
<p class="mx-net" data-out="pays">${G0.pays}</p>
<details><summary>Show the math</summary><table data-out="math"></table></details>
<a class="mx-btn" href="#book">Get my free visibility check</a>
</div>
</div>
</div></section>`;

/* ---------- Compare ---------- */
const CMP = [
  ["Published price", "$400 a month per location, all items below included", "Practice Automation bundle: $799 per physician a month (standard), from $399 at low claim volume. Website and reputation are listed under “Practice Marketing” with no price shown.", "Base plan from $199 a month. Online scheduling is a $149 bundle. Reviews are another $149 bundle.", "No price published. Custom quote by sales."],
  ["Website built for you", "Yes, included", "Listed under Practice Marketing; price not published", "Not listed in published plans", "Not stated on its pricing guide"],
  ["Online new-patient booking", "Yes, included", "“Depending on your bundle”", "Yes, in the $149 bundle", "Not stated"],
  ["Google reviews by text", "Yes, included", "Yes, in bundles; separate texting compliance fee", "Yes, in the $149 bundle", "Yes, core product"],
  ["Setup fee", "$0", "One-time onboarding fee, amount not published", "Onboarding included", "Not published"],
  ["Leaving", "After 90 days, 30 days' notice. No cancellation fee.", "Auto-renews unless you give notice 60 days before term ends. Fees non-cancellable; early termination fee possible.", "No long-term contract required", "Typically annual agreements"],
  ["Who owns the website and Google profile", "You do, in writing", "Ask before signing", "Ask before signing", "Ask before signing"],
  ["A real team that does the work", "Yes. We build, post and report for you.", "Mainly software you run; services vary", "Software you run", "Software you run"],
];
const compare = `<section class="mx mx-sec" id="compare"><div class="wrap">
${head("Compare before you choose", 'How we compare with <span class="hl">Tebra, Weave and Birdeye</span>', "These companies make good software. Most are built for bigger practices with bigger budgets. Here is what each one publishes.")}
<div class="gw-tbl-wrap" tabindex="0" role="region" aria-label="Comparison table, scrolls sideways on small screens">
<table class="gw-tbl"><thead><tr><th scope="col">What matters</th><th scope="col" class="gw-us">Medical Office Force</th><th scope="col">Tebra</th><th scope="col">Weave</th><th scope="col">Birdeye</th></tr></thead>
<tbody>${CMP.map(([k, us, ...o]) => `<tr><th scope="row">${esc(k)}</th><td class="gw-us">${ic("check")}<span>${esc(us)}</span></td>${o.map((t) => `<td>${esc(t)}</td>`).join("")}</tr>`).join("")}</tbody></table>
</div>
<p class="gw-src">Based on each company's public web pages, checked December 2026. Prices change, so ask each company for a written quote. Sources: <a href="https://www.tebra.com/pricing/overview" target="_blank" rel="noopener nofollow">Tebra pricing</a>, <a href="https://www.tebra.com/pricing-policy/" target="_blank" rel="noopener nofollow">Tebra pricing policy</a>, <a href="https://www.getweave.com/plans/" target="_blank" rel="noopener nofollow">Weave plans</a>, <a href="https://birdeye.com/blog/what-does-birdeye-cost" target="_blank" rel="noopener nofollow">Birdeye pricing guide</a>. Tebra, Weave and Birdeye are trademarks of their owners. We are not connected with them.</p>
</div></section>`;

/* ---------- Pricing ---------- */
const PLANS = [
  { name: "Growth", price: "$400", popular: true, forWho: "Everything a solo or small practice needs to be found and booked online.", lead: "",
    items: ["Website built, hosted and managed, with a new-patient landing page", "Online appointment calendar for new patients", "Google Business Profile managed: hours, photos, services, posts", "Text message review requests to patients after visits", "Name, address and phone matched on Google, Bing and Apple Maps", "On-site and technical search (SEO) work", "4 Facebook and Instagram posts a month", "1 long video a month", "Monthly report and a 30-minute call"] },
  { name: "Premium", price: "$800", forWho: "For practices ready to grow fast across a wider area, up to 60 miles.", lead: "Everything in Growth, plus:",
    items: ["Up to 12 website pages: one for each service, plus a blog", "Pages for nearby towns to reach patients up to 60 miles away", "4 blog articles a month, written for local search", "8 Google posts a month and replies to every review", "10 new directory listings a month, linked to your website", "Search tracking for up to 20 phrases, plus links from other sites", "Social posts, reels and carousels on up to 3 platforms", "Detailed report and a 60-minute call every 2 weeks"] },
];
const ADDONS = [
  ["megaphone", "Google and Facebook ads", "We set up and manage ads that show only to people within your chosen distance. Priced by written quote. Ad spend is paid directly to Google or Meta.", "#book", "Ask about ads"],
  ["phone", "AI Receptionist", "Answers your phone 24 hours a day and books appointments. From $250 a month.", "/ai-voice-agent-for-healthcare/", "Learn more"],
  ["wallet", "Medical billing", "Get paid faster for the new visits. From 2.5% of what we collect.", "/revenue-cycle-management/", "Learn more"],
];
const pricing = `<section class="mx mx-band" id="pricing"><div class="wrap">
${head("Simple pricing", 'One low monthly price. <span class="hl">Website included.</span>', "No setup fee. The price stays the same for your first 12 months. Per location.")}
<div class="mx-plans gw-plans">${PLANS.map((p) => `<article class="mx-plan${p.popular ? " mx-pop" : ""}">
${p.popular ? '<span class="mx-badge">Most popular</span>' : ""}<h3>${p.name}</h3>
<p class="mx-for">${esc(p.forWho)}</p>
<div class="mx-price">${p.price}<small> a month</small></div>
${p.lead ? `<p class="rc-incl">${esc(p.lead)}</p>` : ""}
<ul>${p.items.map(li).join("")}</ul>
<a class="mx-btn${p.popular ? "" : " mx-out"}" href="#book">Choose ${p.name}</a>
</article>`).join("\n")}</div>
<div class="gw-addons">${ADDONS.map(([i, t, d, h, c]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p><a href="${h}">${esc(c)}${ic("arrow-right")}</a></div>`).join("")}</div>
<div class="mx-pfoot"><div><b>No setup fee</b>We build your website at no extra charge.</div><div><b>90 days, then month to month</b>After 90 days, cancel with 30 days' notice by email.</div><div><b>You own it all</b>Domain, website, Google profile and content. Logins returned within 10 business days if you leave.</div><div><b>Fast changes</b>Content edits in 2 to 3 business days. Urgent website problems within 24 hours.</div></div>
</div></section>`;

/* ---------- Review promise ---------- */
const PROMISE = [
  ["users", "Every patient is asked the same way", "We never screen out unhappy patients before asking for a review."],
  ["shield-check", "No fake or paid reviews", "Never. Not by us, not by anyone we hire."],
  ["lock", "Patient privacy first", "If we text your patients, we sign a HIPAA Business Associate Agreement first. We never post a patient's name, photo or story without their written permission."],
  ["message", "Safe review replies", "When we reply to reviews (Premium plan), we never confirm that someone is your patient or mention their care."],
];
const promise = `<section class="mx mx-sec" id="promise"><div class="wrap">
${head("Our review promise", 'Honest reviews, <span class="hl">done the right way</span>', "Fake reviews and shortcuts can get a Google profile suspended. We protect your name.")}
<div class="mx-feat gw-get">${PROMISE.map(([i, t, d]) => `<div><span class="mx-tile-ic">${ic(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
</div></section>`;

/* ---------- FAQ ---------- */
const FAQ = [
  ["Is the website really included in the monthly price?", "Yes. There is no setup fee. We build the website, host it, keep it secure and make your content changes as part of your monthly plan."],
  ["Who owns my website and Google profile?", "You do. Your domain name, website, Google Business Profile, social media accounts and the content we create for you belong to you once paid for. If you leave, we return all logins within 10 business days."],
  ["How does online booking work?", "New patients pick a day and time from the calendar on your website or Google profile and send a request. Your office gets it right away and confirms with the patient by phone or text. You decide which days and times are offered."],
  ["How do you get us more Google reviews?", "After a visit, patients get a short text with a link to your Google review page. Everyone is asked the same way. We never write fake reviews, pay for reviews, or hide requests from unhappy patients. If we text your patients, we sign a HIPAA Business Associate Agreement with you first."],
  ["What does “60-mile reach” mean?", "We work to make your practice show up for patients in the towns around you: your Google profile service area, pages on your website for nearby towns, matching directory listings, and, if you choose, ads shown only within your chosen distance. Search results depend on Google, so no company can guarantee a ranking."],
  ["Can you guarantee more new patients?", "No honest company can. Search rankings, reviews and bookings depend on things outside our control. What we promise is the work in your plan, done well, and a clear report every month so you can see the results."],
  ["How long is the contract?", "The first 90 days, then month to month. After the first 90 days, you can cancel for any reason with 30 days' notice by email. There is no cancellation fee."],
  ["I already have a website. Can you work with it?", "Yes. We can improve and manage the website you have, or rebuild it if that is better and faster. The free visibility check will show which makes more sense."],
  ["Is ad spend included?", "No. If you choose ads, you pay Google or Meta directly for the ads, and our management is priced by written quote."],
];
const faq = `<section class="mx mx-sec" id="faq-growth"><div class="wrap mx-faq-wrap">
${head("Questions", 'Frequently asked <span class="hl">questions</span>')}
<div class="mx-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
</div></section>`;

const final = `<section class="hp-final">
<div class="wrap"><div class="hp-final-band">
<div><h2>See what patients see when they search for you.</h2><p>The visibility check is free and takes about 2 minutes to start. We walk you through what we find and how to fix it.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="#book">Get my free visibility check</a><a class="hp-final-call" href="${MAIN.href}">${ic("phone")}<span>Or call ${MAIN.text}</span></a><a class="hp-final-call" href="${DR_CAL}" target="_blank" rel="noopener" data-track="dr_15min">${ic("stethoscope")}<span>Or book 15 minutes with Dr. Agrawal</span></a></div>
</div></div>
</section>`;

const html = `<div class="hp-page hp-ai hp-rcm hp-growth">\n${[hero, subnav, why, how, get, example, demo, reach, calc, compare, pricing, promise, faq, book, final].join("\n")}\n</div>`;
fs.writeFileSync(path.join(root, "content", "growth-v2.html"), html);
console.log(`growth-v2: ${html.length} characters`);

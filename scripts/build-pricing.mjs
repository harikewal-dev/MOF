// Builds content/pricing-v2.html: one page with the current published prices of every service,
// taken from the redesigned service pages (decided by Dr. Agrawal, December 2026). Each block links to its page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (n) => `<span class="ic ic-${n}" aria-hidden="true"></span>`;
const li = (t) => `<li>${ic("check")}<span>${esc(t)}</span></li>`;
const MAIN = { text: "877-581-8810", href: "tel:+1-877-581-8810" };

const SERVICES = [
  { id: "billing", icon: "wallet", name: "Medical billing (RCM)", url: "/revenue-cycle-management/", lead: "A percent of what we collect. No setup fee, no monthly minimum.",
    tiers: [["Basic", "2.5%", "of collections", "Claims, payment posting, denials, follow-up and reports"], ["Enhanced", "4%", "of collections", "Adds daily eligibility checks, prior authorizations and patient payments", true], ["Comprehensive", "6%", "of collections", "Adds patient statements and collections; clearinghouse and software fees covered"]],
    terms: ["Free billing analysis in 5 business days", "Monthly invoice, due within 15 days", "After the first term, 30 days' written notice"], cta: "See billing details" },
  { id: "ai", icon: "phone", name: "AI receptionist", url: "/ai-voice-agent-for-healthcare/", lead: "A monthly plan plus usage. Your first 30 days are free.",
    tiers: [["Standalone", "$250", "a month", "24/7 answering, confirmations, no-show recovery and review requests"], ["Google Calendar", "$349", "a month", "Books, moves and cancels visits in Google Calendar", true], ["EMR integrated", "$499", "a month", "Books visits directly in your EMR or practice system"]],
    terms: ["Plus $0.35 per AI minute and $0.08 per text", "Standalone also $1,500 a year", "Hear it now: call 706-813-3552"], cta: "See AI receptionist details" },
  { id: "growth", icon: "star", name: "Website and Google reviews", url: "/digital-marketing-solutions/", lead: "Per location. Website build included, no setup fee.",
    tiers: [["Growth", "$400", "a month", "Website, online booking, Google profile, review requests, monthly report", true], ["Premium", "$800", "a month", "Adds town pages, blog articles, review replies and more listings, up to 60 miles"]],
    terms: ["Price fixed for your first 12 months", "First 90 days, then month to month with 30 days' notice", "You own your website, domain and Google profile"], cta: "See practice growth details" },
  { id: "va", icon: "users", name: "Virtual medical assistants", url: "/virtual-staffing-solutions/", lead: "Pay by the hour for one dedicated, HIPAA-trained assistant.",
    tiers: [["Full time", "$9", "an hour", "40 hours a week, about $1,560 a month", true], ["Part time", "$12", "an hour", "At least 4 hours a day or 20 hours a week, about $1,040 a month"]],
    terms: ["No setup fee: matching, training and onboarding included", "Business Associate Agreement signed with your practice", "30 days' written notice"], cta: "See virtual assistant details" },
  { id: "pm", icon: "building", name: "Full practice management", url: "/practice-management/", lead: "One fee for billing, the AI-assisted EMR, the AI receptionist, booking and your website.",
    tiers: [["Monthly minimum", "$2,000", "a month", "The least you pay in any month"], ["Or", "10%", "of collections", "Of the money your practice receives that month"], ["Or", "50%", "of the increase", "Over the same month last year"]],
    terms: ["Your fee is whichever of the three is highest", "No setup fee. Billing starts within 7 days of signing", "3-year minimum only if we move your old charts; otherwise 30 days' notice"], cta: "See practice management details", fee: true },
];

const nav = `<nav class="pr-jump" aria-label="Jump to a service">${SERVICES.map((s) => `<a href="#${s.id}">${ic(s.icon)}<span>${esc(s.name)}</span></a>`).join("")}</nav>`;
const blocks = SERVICES.map((s) => `<section class="pr-svc" id="${s.id}" aria-labelledby="h-${s.id}">
<div class="pr-svc-head"><span class="hp-ways-ic">${ic(s.icon)}</span><div><h2 id="h-${s.id}">${esc(s.name)}</h2><p>${esc(s.lead)}</p></div><a class="btn btn-ghost" href="${s.url}">${esc(s.cta)}</a></div>
<div class="pr-tiers${s.fee ? " pr-fee" : ""}" style="--n:${s.tiers.length}">${s.tiers.map(([n, p, u, d, pop]) => `<div class="pr-tier${pop ? " pr-pop" : ""}">${pop ? '<span class="pr-badge">Most chosen</span>' : ""}<b>${esc(n)}</b><strong>${esc(p)}</strong><small>${esc(u)}</small><p>${esc(d)}</p></div>`).join("")}</div>
<ul class="pr-terms">${s.terms.map(li).join("")}</ul>
</section>`).join("\n");

const html = `<div class="hp-page pr-page">
<section class="pr-hero"><div class="wrap">
<span class="eyebrow">Pricing</span>
<h1>Clear prices, <span class="hl">published for every service</span></h1>
<p class="lead">No hidden fees and no setup fees. Start with one service or hand us the whole back office. Each service page has a calculator, so you can see your own numbers.</p>
${nav}
</div></section>
<div class="wrap pr-list">
${blocks}
<section class="pr-other"><h2>Other services</h2><p>Chronic care management, remote patient and therapeutic monitoring, provider credentialing, healthcare IT and telehealth are quoted to your practice. <a href="/our-services/">See all services</a>.</p></section>
</div>
<section class="hp-final"><div class="wrap"><div class="hp-final-band">
<div><h2>Not sure which fits?</h2><p>Tell us what is hardest in your practice. We will show you the right service and your exact price, at no cost.</p></div>
<div class="hp-final-actions"><a class="btn btn-white btn-lg" href="/request-a-demo/">Book a free consultation</a><a class="hp-final-call" href="${MAIN.href}">${ic("phone")}<span>Or call ${MAIN.text}</span></a><a class="hp-final-call" href="/#finder">${ic("search")}<span>Or use the problem finder</span></a></div>
</div>
<p class="hp-final-legal">Prices shown are starting prices; your written agreement sets the final terms. Results depend on each practice and are not guaranteed.</p>
</div></section>
</div>`;
fs.writeFileSync(path.join(root, "content", "pricing-v2.html"), html);
console.log(`pricing-v2: ${html.length} characters`);

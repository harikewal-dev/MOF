/**
 * The problems independent practices bring to us, each matched to the service that fixes it.
 * One list feeds both the homepage "Where does your practice hurt?" finder and the welcome guide,
 * so the two always say the same thing. Only facts already published on the site are used here
 * (prices, response times, hours, languages); nothing is a promised statistic.
 *
 * id         short key, also sent to analytics and to the booking form (?problem=)
 * label      the problem in a practitioner's words
 * short      chip text
 * icon       file in /assets/icons/
 * img        illustration in /assets/img/
 * service    value of the booking form's "What do you need help with?" field
 * bottleneck value of the booking form's matching checkbox, if there is one
 * url        the page that explains the fix
 * fixes      what we do, three lines
 * changes    what the practice gets
 * keywords   words and phrases that point to this problem in free text
 */
export const PROBLEMS = [
  {
    id: "denials",
    label: "Claims get denied or paid late",
    short: "Denied or late claims",
    icon: "file-x",
    img: "denial.svg",
    service: "rcm",
    bottleneck: "High denials",
    url: "/revenue-cycle-management/",
    linkText: "See how our billing works",
    fixes: [
      "AI checks eligibility, authorizations and patient costs before the visit, so claims go out clean.",
      "Our billing team works every denial and appeal, and follows up with payers until claims are paid.",
      "You see your numbers in real time and review results with us every month.",
    ],
    changes: "Most of your cash in by day 30. Billing is a percentage of what we collect, 4.5% to 7.5%.",
    keywords: ["denial", "denied", "deny", "reject", "claim", "paid late", "slow pay", "not getting paid", "underpaid", "ar ", "a/r", "accounts receivable", "aging", "cash flow", "revenue", "billing", "coding", "coder", "write off", "write-off", "eob", "era", "remit", "appeal", "payer", "insurance pays", "reimbursement", "rcm", "losing money", "lose money", "money", "leaking", "profit", "income", "paid"],
  },
  {
    id: "calls",
    label: "Patients can't get through on the phone",
    short: "Missed calls and voicemail",
    icon: "phone-missed",
    img: "receptionist.svg",
    service: "ai-receptionist",
    bottleneck: "Missed calls / voicemail",
    url: "/ai-voice-agent-for-healthcare/",
    linkText: "See how the AI receptionist works",
    fixes: [
      "An AI receptionist answers every call in under two seconds, 24/7, in English and Spanish.",
      "It books appointment requests, answers common questions and tells callers it is an AI assistant.",
      "Your team gets a written summary of every call, so nothing is lost.",
    ],
    changes: "Ready in 2 to 3 days for $250 a month plus usage. Call it yourself first: 706-813-3552.",
    keywords: ["phone", "call", "calls", "voicemail", "voice mail", "on hold", "hold time", "missed", "front desk", "receptionist", "answering", "after hours", "after-hours", "spanish", "busy", "ring", "appointment request", "scheduling call", "lines", "can't get through", "cant get through", "overload", "reach us", "can't reach", "cant reach", "no one answers", "nobody answers", "answer the phone", "hang up", "abandoned"],
  },
  {
    id: "priorauth",
    label: "Prior authorizations hold up care",
    short: "Prior-auth delays",
    icon: "clipboard-clock",
    img: "auth.svg",
    service: "rcm",
    bottleneck: "Prior-auth delays",
    url: "/prior-authorization/",
    linkText: "See prior authorization support",
    fixes: [
      "We check which orders and procedures need authorization before the visit is booked.",
      "Requests are prepared, submitted and tracked with the payer until a decision comes back.",
      "Delays are flagged early, so your schedule and your patients aren't left waiting.",
    ],
    changes: "Fewer last-minute reschedules and fewer denials for missing authorizations.",
    keywords: ["prior auth", "prior-auth", "prior authorization", "preauth", "pre-auth", "authorization", "authorisation", "pre-cert", "precert", "approval", "peer to peer", "step therapy", "auth"],
  },
  {
    id: "balances",
    label: "Patient balances go unpaid",
    short: "Unpaid patient balances",
    icon: "wallet",
    img: "collections.svg",
    service: "rcm",
    bottleneck: "Slow collections",
    url: "/patient-collection-solutions-improve-healthcare-revenue-recovery/",
    linkText: "See patient collections",
    fixes: [
      "Insurance is verified before every visit, so you know what the patient owes.",
      "Patients get a clear cost estimate before they come in, including good faith estimates.",
      "Balances are collected before or at the visit instead of chased by statement for months.",
    ],
    changes: "Fewer surprise bills for patients and fewer balances sent to collections.",
    keywords: ["patient balance", "balances", "copay", "co-pay", "deductible", "self pay", "self-pay", "statement", "patients don't pay", "patients dont pay", "collect", "collections", "estimate", "good faith", "eligibility", "verify insurance", "insurance verification", "coverage", "bad debt"],
  },
  {
    id: "staffing",
    label: "We're short-staffed in billing or the front office",
    short: "Staffing shortage",
    icon: "user-plus",
    img: "staffing.svg",
    service: "staffing",
    bottleneck: "Staffing shortage",
    url: "/virtual-staffing-solutions/",
    linkText: "See virtual staffing",
    fixes: [
      "Trained remote billers, coders, schedulers and medical assistants join your team.",
      "We handle recruiting, training and cover, so you skip the hiring hassle.",
      "They work in your systems, on your schedule, under a signed BAA.",
    ],
    changes: "Open seats filled without another job posting, and work that stops piling up.",
    keywords: ["staff", "staffing", "short staffed", "short-staffed", "hire", "hiring", "turnover", "quit", "resigned", "biller", "scheduler", "medical assistant", "assistant", "data entry", "overwhelmed", "burnout", "burned out", "help", "workload", "backlog", "admin work", "paperwork"],
  },
  {
    id: "care",
    label: "We're missing care management revenue",
    short: "Care program revenue",
    icon: "heart-pulse",
    img: "ccm.svg",
    service: "ccm",
    bottleneck: "Care management revenue",
    url: "/chronic-care-management/",
    linkText: "See care management",
    fixes: [
      "Our care managers run chronic care management check-ins with your patients every month.",
      "Remote patient and therapeutic monitoring, with connected devices set up for patients.",
      "Time and readings are documented and billed correctly under your practice.",
    ],
    changes: "Patients get support between visits, and your practice earns for care it already gives.",
    keywords: ["ccm", "chronic care", "care management", "rpm", "remote patient monitoring", "remote monitoring", "rtm", "therapeutic monitoring", "between visits", "medicare", "device", "devices", "blood pressure", "glucose", "monitoring", "care plan", "chronic"],
  },
  {
    id: "credentialing",
    label: "A new provider can't bill yet",
    short: "Credentialing delays",
    icon: "badge-check",
    img: "credential.svg",
    service: "credentialing",
    bottleneck: "",
    url: "/provider-credentialing-enrollment-solutions/",
    linkText: "See credentialing",
    fixes: [
      "We prepare and submit credentialing and payer enrollment for each new provider.",
      "Applications are followed up with every payer until the provider is approved.",
      "Re-credentialing dates are tracked so nobody falls out of network.",
    ],
    changes: "New providers start billing sooner, with fewer claims held for enrollment.",
    keywords: ["credential", "credentialing", "enroll", "enrollment", "payer enrollment", "new provider", "new doctor", "new physician", "caqh", "npi", "in network", "in-network", "panel", "paneled", "contract", "recredential"],
  },
  {
    id: "growth",
    label: "We need more new patients",
    short: "Too few new patients",
    icon: "trending-up",
    img: "marketing.svg",
    service: "marketing",
    bottleneck: "Need more new patients",
    url: "/digital-marketing-solutions/",
    linkText: "See digital marketing",
    fixes: [
      "Search engine optimization so patients nearby find your practice on Google.",
      "Pay-per-click ads and social media aimed at the patients you want to see.",
      "A fast, clear website that turns visits into appointment requests.",
    ],
    changes: "More of the right patients finding you, with reports that show where they came from.",
    keywords: ["new patients", "more patients", "marketing", "seo", "google", "ads", "advertising", "website", "reviews", "social media", "facebook", "instagram", "grow", "growth", "referrals", "visibility", "empty schedule"],
  },
  {
    id: "software",
    label: "Our software and systems don't work together",
    short: "Software and interfaces",
    icon: "plug",
    img: "it.svg",
    service: "it",
    bottleneck: "",
    url: "/healthcare-it/",
    linkText: "See healthcare IT",
    fixes: [
      "Practice management software and an electronic health record built for independent practices.",
      "HL7 lab interfaces and data automation, so results and orders stop being re-typed.",
      "Secure cloud hosting and support from one team.",
    ],
    changes: "Less double entry and fewer systems to log into, with one team to call.",
    keywords: ["software", "ehr", "emr", "system", "systems", "interface", "hl7", "lab results", "labs", "integration", "integrate", "data", "practice management", "pm system", "athena", "eclinicalworks", "ecw", "epic", "nextgen", "it ", "computer", "server", "cloud", "double entry", "re-typing"],
  },
  {
    id: "switch",
    label: "We're unhappy with our billing company",
    short: "Switching billing companies",
    icon: "repeat",
    img: "switch.svg",
    service: "rcm",
    bottleneck: "Slow collections",
    url: "/switch-billing-company/",
    linkText: "See how switching works",
    fixes: [
      "We plan the move with you and take over claims on a dated schedule.",
      "Open claims and aging accounts are picked up and worked, not left behind.",
      "You see every number in real time, so you're never guessing what your biller is doing.",
    ],
    changes: "A switch planned in about 30 days, priced as a percentage of what we collect.",
    keywords: ["billing company", "biller", "switch", "switching", "change billing", "outsource", "outsourced", "vendor", "unhappy", "not happy", "no reports", "transparency", "fire our"],
  },
];

/** The problem a free-text description points to most, or null if nothing matches. */
export function matchProblems(text, limit = 3) {
  const t = ` ${String(text || "").toLowerCase().replace(/[^a-z0-9/\-' ]+/g, " ").replace(/\s+/g, " ")} `;
  if (t.trim().length < 3) return [];
  const scored = PROBLEMS.map((p) => {
    let score = 0;
    for (const k of p.keywords) {
      const key = k.toLowerCase();
      if (t.includes(key.startsWith(" ") || key.endsWith(" ") ? key : ` ${key}`)) score += key.includes(" ") ? 3 : 2;
    }
    return { p, score };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.p);
}

export const CONTACT = { phone: "877-581-8810", phoneHref: "tel:+1-877-581-8810", demoLine: "706-813-3552", demoHref: "tel:+1-706-813-3552" };

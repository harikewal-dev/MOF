// Readable names for the plan a visitor picked on a booking form (sent to monday.com, Jotform and email).
const PLAN_LABELS = {
  unsure: "Not sure yet (help me choose)",
  // Medical billing packages
  basic: "Billing: Basic, 2.5% of collections",
  enhanced: "Billing: Enhanced, 4% of collections",
  comprehensive: "Billing: Comprehensive, 6% of collections",
  // AI receptionist plans
  standalone: "AI receptionist: Standalone, $250 a month",
  calendar: "AI receptionist: Google Calendar, $349 a month",
  emr: "AI receptionist: EMR integrated, $499 a month",
  // Website and Google reviews
  growth: "Practice growth: Growth, $400 a month",
  premium: "Practice growth: Premium, $800 a month",
  ads: "Practice growth: ads management (quote)",
  // Virtual assistants
  "va-full": "Virtual assistant: full time, $9 an hour",
  "va-part": "Virtual assistant: part time, $12 an hour",
  // Full practice management
  pm: "Full practice management, from $2,000 a month",
  // Retired plans, for requests sent before December 2026
  standard: "Standard AI, 4.5% of collections (retired plan)",
  velocity: "Velocity AI, 5.0% of collections (retired plan)",
  enterprise: "Complete Enterprise AI, 7.5% of collections (retired plan)",
};

const SERVICE_LABELS = {
  rcm: "Revenue cycle management / medical billing",
  "ai-receptionist": "AI receptionist / phone answering",
  ccm: "Chronic care management",
  rpm: "Remote patient monitoring",
  rtm: "Remote therapeutic monitoring",
  telehealth: "Telehealth",
  credentialing: "Provider credentialing",
  staffing: "Virtual staffing",
  it: "Healthcare IT / EHR / interfaces",
  marketing: "Digital marketing",
  "practice-management": "Full practice management",
  multiple: "Several services (help me choose)",
};

const ALLOWED_BOTTLENECKS = new Set([
  "High denials",
  "Slow collections",
  "Prior-auth delays",
  "Missed calls / voicemail",
  "Front-desk overload",
  "Staffing shortage",
  "Care management revenue",
  "Need more new patients",
]);

const ALLOWED_COLLECTIONS = new Set(["lt50", "50-150", "150-300", "300plus"]);
// Every plan a booking form can offer (see PLAN_LABELS), including retired ones.
const ALLOWED_PLANS = new Set(Object.keys(PLAN_LABELS));
const ALLOWED_ROLES = new Set([
  "Physician / practice owner",
  "Practice manager",
  "Office manager",
  "Billing manager",
  "Other",
]);
const ALLOWED_PROVIDERS = new Set(["1", "2–5", "6–15", "16 or more"]);
const ALLOWED_BILLING = new Set([
  "In-house staff",
  "Outsourced billing company",
  "Mix of both",
  "Not sure",
]);

function cleanString(value, max = 500) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

function fail(message, code = "INVALID_REQUEST", statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  throw error;
}

export function normalizeAndValidate(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("Invalid form submission.");

  // The existing hidden honeypot field is retained. Do not tell bots which check failed.
  if (cleanString(raw.website, 300)) fail("Unable to process this request.", "SPAM_DETECTED", 400);

  const service = cleanString(raw.service, 80);
  if (!Object.hasOwn(SERVICE_LABELS, service)) fail("Please choose a valid service.");

  const specialty = cleanString(raw.specialty, 120);
  if (!specialty) fail("Please choose your medical specialty.");

  const collections = cleanString(raw.collections, 20);
  if (!ALLOWED_COLLECTIONS.has(collections)) fail("Please choose a valid monthly collections range.");

  const bottlenecks = Array.isArray(raw.bottlenecks)
    ? [...new Set(raw.bottlenecks.map((x) => cleanString(x, 80)).filter((x) => ALLOWED_BOTTLENECKS.has(x)))]
    : [];
  if (!bottlenecks.length) fail("Please select at least one practice bottleneck.");

  const name = cleanString(raw.name, 120);
  const role = cleanString(raw.role, 80);
  const practice = cleanString(raw.practice, 160);
  const email = cleanString(raw.email, 254).toLowerCase();
  const phone = cleanString(raw.phone, 50);
  const providers = cleanString(raw.providers, 30);
  const billing = cleanString(raw.billing, 80);
  const plan = cleanString(raw.plan || "unsure", 30);
  const notes = cleanString(raw.notes, 1500);

  if (name.length < 2) fail("Please enter your name.");
  if (!ALLOWED_ROLES.has(role)) fail("Please choose a valid role.");
  if (practice.length < 2) fail("Please enter your practice name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail("Please enter a valid email address.");
  if (phone.replace(/\D/g, "").length < 10) fail("Please enter a valid phone number.");
  if (!ALLOWED_PROVIDERS.has(providers)) fail("Please choose a valid provider count.");
  if (!ALLOWED_BILLING.has(billing)) fail("Please choose a valid billing arrangement.");
  if (!ALLOWED_PLANS.has(plan)) fail("Please choose a valid plan option.");
  if (raw.consent !== true) fail("Please provide contact consent before submitting.");

  const slotDate = new Date(raw.slotISO);
  if (!raw.slotISO || Number.isNaN(slotDate.getTime())) fail("Please select a valid preferred date and time.");
  const now = Date.now();
  if (slotDate.getTime() < now - 5 * 60 * 1000 || slotDate.getTime() > now + 90 * 24 * 60 * 60 * 1000) {
    fail("Please choose a preferred date within the next 90 days.");
  }
  // Validate the preferred slot against the form's published weekday/working-hour window.
  const etParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(slotDate).reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});
  const etHour = Number(etParts.hour);
  const etMinute = Number(etParts.minute);
  if (["Sat", "Sun"].includes(etParts.weekday) || etHour < 9 || etHour > 16 || ![0, 30].includes(etMinute) || (etHour === 16 && etMinute > 30)) {
    fail("Please choose a weekday time between 9:00 AM and 4:30 PM Eastern.");
  }

  const page = cleanString(raw.page, 300);
  const visitorTZ = cleanString(raw.visitorTZ, 100);
  const slotET = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(slotDate) + " Eastern";

  return Object.freeze({
    service,
    serviceLabel: SERVICE_LABELS[service],
    specialty,
    collections,
    collectionsLabel: ({
      lt50: "Under $50,000",
      "50-150": "$50,000 – $150,000",
      "150-300": "$150,000 – $300,000",
      "300plus": "$300,000 or more",
    })[collections],
    bottlenecks,
    plan,
    name,
    role,
    practice,
    email,
    phone,
    providers,
    billing,
    notes,
    slotISO: slotDate.toISOString(),
    slotET,
    visitorTZ,
    page,
    consent: true,
  });
}

export function formatLeadDetails(lead) {
  const lines = [
    `Contact: ${lead.name} (${lead.role})`,
    `Practice: ${lead.practice}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone}`,
    `Requested service: ${lead.serviceLabel}`,
    `Specialty: ${lead.specialty}`,
    `Estimated monthly collections: ${lead.collectionsLabel}`,
    `Practice bottlenecks: ${lead.bottlenecks.join(", ")}`,
    `Plan interest: ${PLAN_LABELS[lead.plan] || lead.plan}`,
    `Number of providers: ${lead.providers}`,
    `Current billing arrangement: ${lead.billing}`,
    `Preferred meeting time: ${lead.slotET || lead.slotISO}`,
    `Visitor time zone: ${lead.visitorTZ || "Not provided"}`,
    `Enquiry page: ${lead.page || "Not provided"}`,
    `Additional notes: ${lead.notes || "None"}`,
    "Contact consent: Yes",
    "Patient information: Not requested; do not add PHI to this lead record.",
  ];
  // monday long_text columns support up to 2,000 characters.
  let text = lines.join("\n");
  if (text.length > 1950) {
    const notePrefix = "Additional notes: ";
    const noteIndex = text.indexOf(notePrefix);
    if (noteIndex >= 0) {
      const fixed = text.slice(0, noteIndex + notePrefix.length) + "[trimmed]" + text.slice(text.indexOf("\n", noteIndex));
      const available = Math.max(0, 1950 - fixed.length);
      const note = lead.notes.slice(0, available);
      text = text.slice(0, noteIndex) + notePrefix + note + (lead.notes.length > note.length ? "…" : "") + text.slice(text.indexOf("\n", noteIndex));
    }
    text = text.slice(0, 1950);
  }
  return text;
}

export function mondayItemName(lead) {
  return `${lead.practice} — ${lead.name} — ${lead.serviceLabel}`.slice(0, 240);
}

export function getJotformFieldValue(lead, field) {
  const nameParts = lead.name.split(/\s+/);
  const values = {
    ...lead,
    service: lead.serviceLabel,
    collections: lead.collectionsLabel,
    bottlenecks: lead.bottlenecks.join("; "),
    plan: PLAN_LABELS[lead.plan] || lead.plan,
    "name.first": nameParts.shift() || lead.name,
    "name.last": nameParts.join(" "),
    requestedTime: lead.slotET || lead.slotISO,
    details: formatLeadDetails(lead),
  };
  return Object.hasOwn(values, field) ? String(values[field] ?? "") : null;
}

export function parseJsonEnv(value, envName) {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected an object");
    return parsed;
  } catch {
    fail(`${envName} must contain a valid JSON object.`, "SERVER_CONFIGURATION_ERROR", 500);
  }
}

export function stablePayloadHash(value) {
  // FNV-1a is used only to detect key reuse with a changed payload, not as a security hash.
  const input = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function isValidRequestId(value) {
  return typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
}

export function safeProviderError(error) {
  const code = cleanString(error?.code || "UPSTREAM_ERROR", 50).replace(/[^A-Z0-9_]/gi, "_");
  return { status: "FAILED", code };
}

export { SERVICE_LABELS };

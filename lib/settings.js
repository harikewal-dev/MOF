import { one, query } from "./db";
import navigationDefault from "@/content/navigation.json";
import proofDefault from "@/content/proof.json";

export const SETTING_DEFAULTS = {
  navigation: navigationDefault,
  tracking: {
    gtmId: "", ga4Id: "", googleAdsId: "", metaPixelId: "", clarityId: "",
    googleVerification: "", facebookVerification: "", ahrefsVerification: "", bingVerification: "",
    cookieyesSrc: "", consentMode: true, testOnStaging: false, headHtml: "", bodyHtml: "",
    adPixelExcludedPaths: "/health-devices\n/careers\n/jobs",
  },
  seo: {
    siteName: "Medical Office Force",
    defaultOgImage: "/assets/og-image.png",
    noindex: false,
  },
  ai: { apiKeyEnc: "", model: "" },
  monday: { tokenEnc: "", boardId: "", statusLabel: "New" },
  // Welcome guide: opens for first-time visitors, asks what they need and takes them to the right service.
  guide: {
    enabled: true,
    greeting: "Welcome to Medical Office Force",
    subtitle: "What can we help your practice with today?",
    delaySeconds: 3,
    skipLabel: "Skip, I'll explore on my own",
    trustLine: "HIPAA-compliant · Built for independent practices",
    hideOn: "/request-a-demo /contact-us /careers /jobs /privacy-policy /terms-of-use /health-devices",
    groups: [
      {
        icon: "money", label: "Billing & getting paid", blurb: "Medical billing, denials, collections",
        items: [
          { label: "Revenue cycle management (RCM)", blurb: "AI-assisted billing from eligibility to payment", url: "/revenue-cycle-management/" },
          { label: "Denial management", blurb: "Prevent denials before claims go out, recover the rest", url: "/denial-management/" },
          { label: "Patient collections", blurb: "Collect patient balances before and at the visit", url: "/patient-collection-solutions-improve-healthcare-revenue-recovery/" },
          { label: "Insurance eligibility verification", blurb: "Coverage and benefits checked when a visit is booked", url: "/ai-eligibility-verification/" },
          { label: "Prior authorization", blurb: "Authorizations predicted and requested automatically", url: "/prior-authorization/" },
          { label: "Patient cost estimates", blurb: "Accurate out-of-pocket and good faith estimates", url: "/patient-cost-estimates/" },
          { label: "Credentialing & payer enrollment", blurb: "CAQH, Medicare, Medicaid and commercial payers", url: "/provider-credentialing-enrollment-solutions/" },
          { label: "Switching billing companies", blurb: "How to move your billing in 30 days", url: "/switch-billing-company/" },
        ],
      },
      {
        icon: "phone", label: "Front desk & phone calls", blurb: "AI receptionist, after-hours, call overflow",
        items: [
          { label: "Test our AI voice agent now", blurb: "Talk to Daisy live in your browser", url: "#talk-to-daisy" },
          { label: "AI receptionist", blurb: "Every call answered 24/7 in English and Spanish", url: "/ai-voice-agent-for-healthcare/" },
          { label: "After-hours answering", blurb: "Nights, weekends and holidays covered", url: "/after-hours-support-ai-receptionist/" },
          { label: "High call volume", blurb: "Overflow calls answered instantly, no hold music", url: "/high-call-volume-management-for-medical-practices/" },
          { label: "30-day AI receptionist pilot", blurb: "Custom-trained on your practice", url: "/30-day-bespoke-ai-receptionist-pilot-program/" },
        ],
      },
      {
        icon: "heart", label: "Care programs", blurb: "CCM, RPM, RTM and telehealth",
        items: [
          { label: "Chronic care management (CCM)", blurb: "Our care managers call eligible patients every month", url: "/chronic-care-management/" },
          { label: "Remote patient monitoring (RPM)", blurb: "Cellular devices, alerts and accurate billing", url: "/remote-patient-monitoring/" },
          { label: "Remote therapeutic monitoring (RTM)", blurb: "Therapy adherence and patient-reported data", url: "/remote-therapeutic-monitoring/" },
          { label: "Telemedicine", blurb: "Secure video visits, coded and billed correctly", url: "/telehealth/" },
          { label: "Care programs for independent practices", blurb: "CCM, RPM, APCM and BHI, run by our team", url: "/independent-practices/" },
        ],
      },
      {
        icon: "chip", label: "Practice technology", blurb: "EHR, practice software, integrations",
        items: [
          { label: "Electronic health record (EHR)", blurb: "Certified EHR built for independent practices", url: "/electronic-health-record/" },
          { label: "Practice management software", blurb: "Scheduling, billing, coding and eligibility", url: "/practice-management-software/" },
          { label: "ARIA AI platform", blurb: "The AI behind our billing and front desk", url: "/ai-technology/" },
          { label: "HL7 lab interfaces", blurb: "Lab orders and results straight into your EHR", url: "/hl7/" },
          { label: "Data automation", blurb: "Move and clean data between your systems", url: "/data-automation/" },
          { label: "Healthcare IT overview", blurb: "All our technology services in one place", url: "/healthcare-it/" },
        ],
      },
      {
        icon: "users", label: "Staffing & growth", blurb: "Virtual staff, marketing, websites",
        items: [
          { label: "Virtual medical staffing", blurb: "Remote billers, coders, schedulers and assistants", url: "/virtual-staffing-solutions/" },
          { label: "Digital marketing & websites", blurb: "SEO, ads, social media and online reputation", url: "/digital-marketing-solutions/" },
        ],
      },
      { icon: "tag", label: "Pricing", blurb: "Plans and what they include", url: "/pricing/" },
    ],
  },
  // Testimonials and case studies (Content -> Testimonials & case studies). Testimonials copied from the WordPress home page.
  proof: proofDefault,
  // "Talk to Daisy" voice widget (from the WordPress plugin mof-daisy-widget).
  daisy: {
    enabled: true,
    publicKey: "f1ca3f90-d99f-4a18-82e5-fded027e73ca",
    assistantId: "7ecd3790-7e56-46a1-9b61-fab5797ec906",
    supportPhone: "(877) 581-2599",
  },
};

export async function getSetting(key) {
  try {
    const row = await one("SELECT value FROM settings WHERE key = $1", [key]);
    const base = SETTING_DEFAULTS[key];
    if (!row) return base ?? null;
    if (base && typeof base === "object" && !Array.isArray(base)) return { ...base, ...row.value };
    return row.value;
  } catch (e) {
    if (SETTING_DEFAULTS[key] !== undefined) return SETTING_DEFAULTS[key];
    throw e;
  }
}

export async function setSetting(key, value) {
  await query(
    `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)]
  );
}

/** Blocked from search engines unless SITE_INDEXABLE=true, or when the SEO setting turns indexing off. */
export async function isNoindex() {
  if (process.env.SITE_INDEXABLE !== "true") return true;
  const seo = await getSetting("seo");
  return !!seo.noindex;
}

export function siteUrl() {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

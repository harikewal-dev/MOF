import { one, query } from "./db";
import navigationDefault from "@/content/navigation.json";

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
  // Welcome guide: asks first-time visitors what they need and takes them there.
  guide: {
    enabled: true,
    greeting: "Hi there 👋 How can I help you today?",
    subtitle: "Pick what you're looking for and I'll take you straight there.",
    delaySeconds: 4,
    skipLabel: "Skip, I'll look around myself",
    hideOn: "/request-a-demo /contact-us /careers /jobs /privacy-policy /terms-of-use",
    options: [
      { label: "Revenue cycle management (RCM)", url: "/revenue-cycle-management/" },
      { label: "Denial management", url: "/denial-management/" },
      { label: "Telemedicine", url: "/telehealth/" },
      { label: "Test our AI voice agent", url: "#talk-to-daisy" },
      { label: "Pricing", url: "/pricing/" },
      { label: "Something else? Book a free demo", url: "/request-a-demo/" },
    ],
  },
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

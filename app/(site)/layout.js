import SiteShell from "@/components/site/SiteShell";
import SetupNotice, { missingSetup } from "@/components/site/SetupNotice";
import { getSetting } from "@/lib/settings";

/** Site icon from Settings → Site icon (favicon); the built-in icon when none is set. */
export async function generateMetadata() {
  let icon = "/favicon-default.svg";
  try { const b = await getSetting("branding"); if (b?.favicon) icon = b.favicon; } catch {}
  return { icons: { icon: [{ url: icon }], shortcut: [{ url: icon }], apple: [{ url: icon }] } };
}

export const dynamic = "force-dynamic";

export default function SiteLayout({ children }) {
  const missing = missingSetup();
  if (missing.length) return <SetupNotice missing={missing} />;
  return <SiteShell>{children}</SiteShell>;
}

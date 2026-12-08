import SiteShell from "@/components/site/SiteShell";
import SetupNotice, { missingSetup } from "@/components/site/SetupNotice";

export const dynamic = "force-dynamic";

export default function SiteLayout({ children }) {
  const missing = missingSetup();
  if (missing.length) return <SetupNotice missing={missing} />;
  return <SiteShell>{children}</SiteShell>;
}

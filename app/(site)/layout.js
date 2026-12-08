import SiteShell from "@/components/site/SiteShell";

export const dynamic = "force-dynamic";

export default function SiteLayout({ children }) {
  return <SiteShell>{children}</SiteShell>;
}

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getUser, adminSite, isTeam } from "@/lib/auth";
import { siteList, siteForHost } from "@/lib/site";
import AdminNav from "@/components/admin/AdminNav";
import SectionGate from "@/components/admin/SectionGate";
import SetupNotice, { missingSetup } from "@/components/site/SetupNotice";

export default async function Panel({ children }) {
  const missing = missingSetup();
  if (missing.length) return <SetupNotice missing={missing} />;
  // The dashboard lives on the MOF address only; a client domain's /admin goes there.
  const h = await headers();
  const hostSite = await siteForHost(h.get("x-forwarded-host") || h.get("host"));
  if (!hostSite.is_default && process.env.SITE_URL) redirect(`${process.env.SITE_URL.replace(/\/$/, "")}/admin/`);
  const user = await getUser();
  if (!user) redirect("/admin/login");
  const site = await adminSite(user);
  const sites = (await siteList()).filter((s) => s.status !== "archived" && (user.site_ids == null || user.site_ids.map(Number).includes(s.id)));
  return (
    <div className="a-shell">
      <AdminNav user={{ ...user, team: isTeam(user) }} site={site ? { id: site.id, name: site.name, isDefault: site.is_default, mode: site.theme?.mode || "mof", domain: site.domains?.[0] || "", status: site.status } : null} sites={sites.map((s) => ({ id: s.id, name: s.name, domain: s.domains?.[0] || "" }))} />
      <main className="a-main"><SectionGate sections={user.sections ?? null}>{children}</SectionGate></main>
    </div>
  );
}

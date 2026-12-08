import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import AdminNav from "@/components/admin/AdminNav";
import SetupNotice, { missingSetup } from "@/components/site/SetupNotice";

export default async function Panel({ children }) {
  const missing = missingSetup();
  if (missing.length) return <SetupNotice missing={missing} />;
  const user = await getUser();
  if (!user) redirect("/admin/login");
  return (
    <div className="a-shell">
      <AdminNav user={user} />
      <main className="a-main">{children}</main>
    </div>
  );
}

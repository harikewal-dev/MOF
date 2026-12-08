import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import AdminNav from "@/components/admin/AdminNav";

export default async function Panel({ children }) {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  return (
    <div className="a-shell">
      <AdminNav user={user} />
      <main className="a-main">{children}</main>
    </div>
  );
}

import JobEditor from "@/components/admin/JobEditor";
import { getUser, hasRole } from "@/lib/auth";
export default async function Edit({ params }) { const { id } = await params; const u = await getUser(); return <JobEditor id={id} canPublish={hasRole(u, "publisher")} />; }

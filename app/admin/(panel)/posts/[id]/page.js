import PostEditor from "@/components/admin/PostEditor";
import { getUser, hasRole } from "@/lib/auth";
export default async function Edit({ params }) { const { id } = await params; const u = await getUser(); return <PostEditor id={id} canPublish={hasRole(u, "publisher")} />; }

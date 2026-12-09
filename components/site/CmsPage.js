import { getUser } from "@/lib/auth";
import { slashLinks } from "@/lib/urls";
import { withProof } from "@/lib/proof";

export default async function CmsPage({ page }) {
  const user = page.status === "draft" ? await getUser() : null;
  const html = slashLinks(await withProof(page.html));
  return (
    <>
      {user ? <div className="cms-preview-bar">Draft preview: only signed-in editors can see this page. <a href={`/admin/pages/${page.id}`}>Edit</a></div> : null}
      <main id="main" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

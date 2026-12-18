import { getUser } from "@/lib/auth";
import { slashLinks } from "@/lib/urls";
import { withProof } from "@/lib/proof";
import { oneH1 } from "@/lib/headings";

export default async function CmsPage({ page }) {
  const user = page.status === "draft" ? await getUser() : null;
  const html = oneH1(slashLinks(await withProof(page.html)), 1);
  return (
    <>
      {user ? <div className="cms-preview-bar">Draft preview: only signed-in editors can see this page. <a href={`/admin/pages/${page.id}`}>Edit</a></div> : null}
      <main id="main" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

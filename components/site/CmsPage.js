import { getUser } from "@/lib/auth";
import { slashLinks } from "@/lib/urls";
import { withProof } from "@/lib/proof";
import { oneH1 } from "@/lib/headings";

/** Structured data saved on the page (JSON only), made safe to put inside a script tag. */
function jsonLd(v) {
  const t = String(v || "").trim();
  if (!t.startsWith("{") && !t.startsWith("[")) return "";
  try { return JSON.stringify(JSON.parse(t)).replace(/</g, "\\u003c"); } catch { return ""; }
}

export default async function CmsPage({ page }) {
  const user = page.status === "draft" ? await getUser() : null;
  const html = oneH1(slashLinks(await withProof(page.html)), 1);
  return (
    <>
      {user ? <div className="cms-preview-bar">Draft preview: only signed-in editors can see this page. <a href={`/admin/pages/${page.id}`}>Edit</a></div> : null}
      {page.page_css ? <style dangerouslySetInnerHTML={{ __html: String(page.page_css).replace(/<\/style/gi, "") }} /> : null}
      {jsonLd(page.head_html) ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(page.head_html) }} /> : null}
      <main id="main" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

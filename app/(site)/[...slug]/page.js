import { notFound, permanentRedirect, redirect } from "next/navigation";
import CmsPage from "@/components/site/CmsPage";
import { getPage, pageMetadata, findRedirect } from "@/lib/content";
import { getUser } from "@/lib/auth";

async function load(slugParts) {
  const path = slugParts.map(decodeURIComponent).join("/");
  const slug = path;
  if (slugParts.length === 1 && slug !== "home" && slug !== "404" && !slug.endsWith(".html")) {
    const page = await getPage(slug);
    if (page && page.status === "published") return { page };
    if (page && page.status === "draft" && (await getUser())) return { page };
  }
  return { path };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { page } = await load(slug);
  if (!page) return {};
  return pageMetadata({ title: page.meta_title || page.title, description: page.meta_description, path: "/" + page.slug, noindex: page.noindex || page.status !== "published" });
}

export default async function Page({ params }) {
  const { slug } = await params;
  const { page, path } = await load(slug);
  if (page) return <CmsPage page={page} />;
  const r = await findRedirect(path);
  if (r) (r.code === 302 ? redirect : permanentRedirect)(r.destination);
  if (path.endsWith(".html")) permanentRedirect("/" + path.replace(/\.html$/, "").replace(/^index$/, ""));
  notFound();
}

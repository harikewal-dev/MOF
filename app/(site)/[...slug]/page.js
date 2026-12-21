import { notFound, permanentRedirect, redirect } from "next/navigation";
import CmsPage from "@/components/site/CmsPage";
import BlogPostView, { loadPost, postMetadata } from "@/components/site/BlogPostView";
import { getPage, pageMetadata, findRedirect } from "@/lib/content";
import { getUser } from "@/lib/auth";
import { pageUrl } from "@/lib/urls";

/** /<slug>/ is a page or, as on the old WordPress site, a blog post. Pages win if both exist. */
async function load(slugParts) {
  const path = slugParts.map(decodeURIComponent).join("/");
  const slug = path;
  if (slugParts.length === 1 && slug !== "home" && slug !== "404" && !slug.endsWith(".html")) {
    const page = await getPage(slug);
    if (page && page.status === "published") return { page };
    if (page && page.status === "draft" && (await getUser())) return { page };
    const post = await loadPost(slug);
    if (post) return { post };
  }
  return { path };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { page, post } = await load(slug);
  if (post) return postMetadata(post);
  if (!page) return {};
  return pageMetadata({ title: page.meta_title || page.title, description: page.meta_description, path: pageUrl(page.slug), noindex: page.noindex || page.status !== "published", canonical: page.canonical_url });
}

export default async function Page({ params }) {
  const { slug } = await params;
  const { page, post, path } = await load(slug);
  if (page) return <CmsPage page={page} />;
  if (post) return <BlogPostView r={post} />;
  const r = await findRedirect(path);
  if (r) (r.code === 302 ? redirect : permanentRedirect)(r.destination);
  if (path.endsWith(".html")) permanentRedirect(pageUrl(path.replace(/\.html$/, "").replace(/^index$/, "")));
  notFound();
}

import { notFound } from "next/navigation";
import CmsPage from "@/components/site/CmsPage";
import { getPage, pageMetadata } from "@/lib/content";

export async function generateMetadata() {
  const page = await getPage("home");
  if (!page) return {};
  return pageMetadata({ title: page.meta_title || page.title, description: page.meta_description, path: "/", noindex: page.noindex, canonical: page.canonical_url });
}

export default async function Home() {
  const page = await getPage("home");
  if (!page) notFound();
  return <CmsPage page={page} />;
}

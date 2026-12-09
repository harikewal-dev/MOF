import { currentSite } from "@/lib/site";
import { permanentRedirect } from "next/navigation";
import BlogList from "@/components/site/BlogList";
import { listCategories, pageMetadata } from "@/lib/content";
import { categoryUrl } from "@/lib/urls";

export async function generateMetadata({ searchParams }) {
  const sp = await searchParams;
  const page = Number(sp?.page || 1);
  const site = await currentSite();
  return pageMetadata({
    title: site.is_default ? "Medical Office Force Blog | Healthcare Tips & Updates" : `Blog | ${site.name}`,
    description: site.is_default ? "Read simple, helpful blogs on healthcare services like billing, EHR, virtual staffing, and more. Stay updated with tips for doctors and medical practices." : `News and articles from ${site.name}.`,
    path: page > 1 ? `/blog/?page=${page}` : "/blog/",
    noindex: page > 1,
  });
}

export default async function BlogIndex({ searchParams }) {
  const sp = await searchParams;
  if (sp?.category) permanentRedirect(categoryUrl(sp.category));
  const page = Math.max(1, Number(sp?.page || 1) || 1);
  return <BlogList page={page} categories={await listCategories()} />;
}

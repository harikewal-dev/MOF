import { permanentRedirect } from "next/navigation";
import BlogList from "@/components/site/BlogList";
import { listCategories, pageMetadata } from "@/lib/content";
import { slugify } from "@/lib/text";

async function find(cat) {
  const categories = await listCategories();
  return { categories, category: categories.find((c) => slugify(c.name) === String(cat).toLowerCase())?.name || "" };
}

export async function generateMetadata({ params, searchParams }) {
  const { cat } = await params;
  const sp = await searchParams;
  const { category } = await find(cat);
  if (!category) return {};
  const page = Number(sp?.page || 1);
  return pageMetadata({
    title: `${category} Archives - Medical Office Force`,
    description: `Medical Office Force articles about ${category} for independent practices.`,
    path: `/category/${slugify(category)}/` + (page > 1 ? `?page=${page}` : ""),
    noindex: page > 1,
  });
}

/** WordPress category archives, at the same addresses as before. */
export default async function CategoryArchive({ params, searchParams }) {
  const { cat } = await params;
  const sp = await searchParams;
  const { categories, category } = await find(cat);
  if (!category) permanentRedirect("/blog/");
  const page = Math.max(1, Number(sp?.page || 1) || 1);
  return <BlogList category={category} page={page} categories={categories} />;
}

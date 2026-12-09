import { permanentRedirect } from "next/navigation";
import { postUrl } from "@/lib/urls";

/** Posts live at /<slug>/ (the WordPress structure). Old /blog/<slug> links move there. */
export default async function OldBlogAddress({ params }) {
  const { slug } = await params;
  permanentRedirect(postUrl(slug));
}

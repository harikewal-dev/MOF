import SiteShell from "@/components/site/SiteShell";
import { getPage } from "@/lib/content";

export const metadata = { title: "Page not found | Medical Office Force", robots: { index: false } };

export default async function NotFound() {
  let html = '<section class="page-hero"><div class="wrap"><h1>Page not found</h1><p class="lead">The page you were looking for has moved or no longer exists.</p><a class="btn btn-primary" href="/">Go to the home page</a></div></section>';
  try {
    const p = await getPage("404");
    if (p?.html) html = p.html;
  } catch {}
  return (
    <SiteShell>
      <main id="main" dangerouslySetInnerHTML={{ __html: html }} />
    </SiteShell>
  );
}

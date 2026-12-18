import { one, many } from "@/lib/db";
import { oneH1 } from "@/lib/headings";
import { getUser } from "@/lib/auth";
import { pageMetadata, formatDate } from "@/lib/content";
import { siteUrl } from "@/lib/content";
import { currentSiteId, currentSite } from "@/lib/site";
import { postUrl, categoryUrl, slashLinks, pageUrl } from "@/lib/urls";

export async function loadPost(slug) {
  const post = await one("SELECT * FROM posts WHERE site_id = $1 AND slug = $2", [await currentSiteId(), slug]);
  if (!post) return null;
  if (post.status === "published" && (!post.published_at || new Date(post.published_at) <= new Date())) return { post, preview: false };
  if (await getUser()) return { post, preview: true };
  return null;
}

export async function postMetadata(r) {
  const p = r.post;
  return pageMetadata({ title: p.meta_title || `${p.title} | ${(await currentSite()).name}`, description: p.meta_description || p.excerpt, path: postUrl(p.slug), image: p.featured_image || undefined, type: "article", noindex: r.preview });
}

export default async function BlogPostView({ r }) {
  const { post, preview } = r;
  const base = await siteUrl();
  const site = await currentSite();
  const sid = post.site_id;
  const org = site.name;
  const url = `${base}${postUrl(post.slug)}`;
  const [newer, older] = await Promise.all([
    one("SELECT slug, title FROM posts WHERE site_id = $2 AND status='published' AND published_at > $1 ORDER BY published_at ASC LIMIT 1", [post.published_at || new Date(), sid]),
    one("SELECT slug, title FROM posts WHERE site_id = $2 AND status='published' AND published_at < $1 ORDER BY published_at DESC LIMIT 1", [post.published_at || new Date(), sid]),
  ]);
  const related = await many(
    `SELECT slug, title, featured_image, published_at FROM posts WHERE site_id = $3 AND status='published' AND id <> $1 AND categories && $2 ORDER BY published_at DESC LIMIT 3`,
    [post.id, post.categories?.length ? post.categories : ["__none__"], sid]
  );
  const ld = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.meta_description || post.excerpt,
    image: post.featured_image || undefined,
    datePublished: post.published_at ? new Date(post.published_at).toISOString() : undefined,
    dateModified: new Date(post.updated_at).toISOString(),
    author: { "@type": "Person", name: post.author_name || org },
    publisher: { "@id": base + "/#organization" },
    mainEntityOfPage: url,
  };
  const share = encodeURIComponent(url);
  const title = encodeURIComponent(post.title);
  return (
    <main id="main">
      {preview ? <div className="cms-preview-bar">Preview ({post.status}). Visitors cannot see this post yet. <a href={`/admin/posts/${post.id}`}>Edit</a></div> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <article>
        <section className="page-hero blog-hero">
          <div className="wrap">
            <div className="hero-text blog-hero-text">
              <nav className="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/blog/">Blog</a></li><li aria-current="page">{post.title}</li></ol></nav>
              {post.categories?.[0] ? <a className="eyebrow" href={categoryUrl(post.categories[0])}>{post.categories[0]}</a> : null}
              <h1>{post.title}</h1>
              <p className="blog-byline">
                By <strong>{post.author_name || org}</strong>
                {post.published_at ? <> &middot; <time dateTime={new Date(post.published_at).toISOString()}>{formatDate(post.published_at)}</time></> : null}
              </p>
            </div>
          </div>
        </section>
        <section style={{ paddingTop: 8 }}>
          <div className="wrap blog-layout">
            <div className="blog-article">
              {post.featured_image ? <img className="blog-featured" src={post.featured_image} alt={post.featured_alt || post.title} /> : null}
              <div className="prose" dangerouslySetInnerHTML={{ __html: oneH1(slashLinks(post.body_html), 0) }} />
              {post.tags?.length ? <p className="blog-tags">{post.tags.map((t) => <span key={t}>#{t}</span>)}</p> : null}
              <div className="blog-share">
                <span>Share:</span>
                <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${share}`} target="_blank" rel="noopener">LinkedIn</a>
                <a href={`https://x.com/intent/post?url=${share}&text=${title}`} target="_blank" rel="noopener">X</a>
                <a href={`https://www.facebook.com/sharer/sharer.php?u=${share}`} target="_blank" rel="noopener">Facebook</a>
                <a href={`mailto:?subject=${title}&body=${share}`}>Email</a>
              </div>
              <nav className="blog-prevnext" aria-label="More articles">
                {older ? <a href={postUrl(older.slug)}><small>&larr; Previous</small>{older.title}</a> : <span />}
                {newer ? <a href={postUrl(newer.slug)} style={{ textAlign: "right" }}><small>Next &rarr;</small>{newer.title}</a> : <span />}
              </nav>
            </div>
            <aside className="blog-aside">
              <div className="side-card">
                <h3>About the author</h3>
                <p className="muted">{site.is_default ? `${post.author_name || org} writes for Medical Office Force, a physician-led partner for independent practices in Athens, Georgia.` : `${post.author_name || org} writes for ${org}.`}</p>
              </div>
              <div className="side-card">
                <h3>Talk to our team</h3>
                <p className="muted">Billing, AI receptionist, care management and staffing for independent practices.</p>
                <a className="btn btn-primary btn-block" href="/request-a-demo/">Book a Demo</a>
              </div>
              {related.length ? (
                <div className="side-card">
                  <h3>Related articles</h3>
                  <ul className="blog-related">{related.map((x) => <li key={x.slug}><a href={postUrl(x.slug)}>{x.title}</a></li>)}</ul>
                </div>
              ) : null}
            </aside>
          </div>
        </section>
      </article>
    </main>
  );
}

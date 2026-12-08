import { listPublishedPosts, listCategories, pageMetadata, formatDate } from "@/lib/content";

export async function generateMetadata({ searchParams }) {
  const sp = await searchParams;
  const cat = sp?.category ? ` – ${sp.category}` : "";
  return pageMetadata({
    title: `Blog${cat} | Medical Office Force`,
    description: "Guides for independent practices on medical billing, CMS rule changes, remote patient monitoring, chronic care management and AI in the front office.",
    path: "/blog",
    noindex: Number(sp?.page || 1) > 1,
  });
}

function href(category, page) {
  const q = new URLSearchParams();
  if (category) q.set("category", category);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return "/blog" + (s ? "?" + s : "");
}

export default async function BlogIndex({ searchParams }) {
  const sp = await searchParams;
  const category = sp?.category || "";
  const page = Math.max(1, Number(sp?.page || 1) || 1);
  const [{ posts, total, pages }, categories] = await Promise.all([listPublishedPosts({ category, page }), listCategories()]);
  return (
    <main id="main">
      <section className="page-hero" style={{ paddingBottom: 32 }}>
        <div className="wrap">
          <div className="hero-text">
            <nav className="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Blog</li></ol></nav>
            <span className="eyebrow">Resources</span>
            <h1>The Medical Office Force blog</h1>
            <p className="lead">Plain-English guides on billing, CMS rule changes, care management and AI for independent practices.</p>
          </div>
        </div>
      </section>
      <section style={{ paddingTop: 8 }}>
        <div className="wrap">
          {categories.length ? (
            <nav className="blog-filters" aria-label="Blog categories">
              <a href="/blog" aria-current={!category ? "page" : undefined}>All posts</a>
              {categories.map((c) => (
                <a key={c.name} href={href(c.name, 1)} aria-current={category.toLowerCase() === c.name.toLowerCase() ? "page" : undefined}>{c.name} ({c.n})</a>
              ))}
            </nav>
          ) : null}
          {posts.length === 0 ? (
            <p className="lead">No posts here yet.</p>
          ) : (
            <div className="blog-grid">
              {posts.map((p) => (
                <article className="blog-card" key={p.id}>
                  <a className="blog-card-media" href={`/blog/${p.slug}`} tabIndex={-1} aria-hidden="true">
                    {p.featured_image ? <img src={p.featured_image} alt="" loading="lazy" /> : <span className="blog-card-ph">MOF</span>}
                  </a>
                  <div className="blog-card-body">
                    <div className="blog-meta">
                      {p.categories?.[0] ? <a className="blog-cat" href={href(p.categories[0], 1)}>{p.categories[0]}</a> : null}
                      <time dateTime={p.published_at ? new Date(p.published_at).toISOString() : undefined}>{formatDate(p.published_at)}</time>
                    </div>
                    <h2><a href={`/blog/${p.slug}`}>{p.title}</a></h2>
                    <p>{p.excerpt}</p>
                    <a className="link-arrow" href={`/blog/${p.slug}`}>Read article</a>
                  </div>
                </article>
              ))}
            </div>
          )}
          {pages > 1 ? (
            <nav className="blog-pager" aria-label="Pagination">
              {page > 1 ? <a href={href(category, page - 1)}>&larr; Newer</a> : <span />}
              <span>Page {page} of {pages}</span>
              {page < pages ? <a href={href(category, page + 1)}>Older &rarr;</a> : <span />}
            </nav>
          ) : null}
        </div>
      </section>
    </main>
  );
}

import { currentSite } from "@/lib/site";
import { listPublishedPosts, formatDate } from "@/lib/content";
import { postUrl, categoryUrl } from "@/lib/urls";

/** Blog address scheme from WordPress: /blog/, /blog/?page=2, /category/<slug>/, /category/<slug>/?page=2 */
function href(category, page) {
  const base = category ? categoryUrl(category) : "/blog/";
  return page > 1 ? `${base}?page=${page}` : base;
}

export default async function BlogList({ category = "", page = 1, categories }) {
  const site = await currentSite();
  const mof = site.is_default;
  const { posts, total, pages } = await listPublishedPosts({ category, page });
  return (
    <main id="main">
      <section className="page-hero" style={{ paddingBottom: 32 }}>
        <div className="wrap">
          <div className="hero-text">
            <nav className="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li>{category ? <><li><a href="/blog/">Blog</a></li><li aria-current="page">{category}</li></> : <li aria-current="page">Blog</li>}</ol></nav>
            <span className="eyebrow">Resources</span>
            <h1>{category ? `${category} articles` : mof ? "The Medical Office Force blog" : `The ${site.name} blog`}</h1>
            {mof ? <p className="lead">Plain-English guides on billing, CMS rule changes, care management and AI for independent practices.</p> : null}
          </div>
        </div>
      </section>
      <section style={{ paddingTop: 8 }}>
        <div className="wrap">
          {categories.length ? (
            <nav className="blog-filters" aria-label="Blog categories">
              <a href="/blog/" aria-current={!category ? "page" : undefined}>All posts</a>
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
                  <a className="blog-card-media" href={postUrl(p.slug)} tabIndex={-1} aria-hidden="true">
                    {p.featured_image ? <img src={p.featured_image} alt="" loading="lazy" /> : <span className="blog-card-ph">MOF</span>}
                  </a>
                  <div className="blog-card-body">
                    <div className="blog-meta">
                      {p.categories?.[0] ? <a className="blog-cat" href={href(p.categories[0], 1)}>{p.categories[0]}</a> : null}
                      <time dateTime={p.published_at ? new Date(p.published_at).toISOString() : undefined}>{formatDate(p.published_at)}</time>
                    </div>
                    <h2><a href={postUrl(p.slug)}>{p.title}</a></h2>
                    <p>{p.excerpt}</p>
                    <a className="link-arrow" href={postUrl(p.slug)}>Read article</a>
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

import { notFound } from "next/navigation";
import { oneH1 } from "@/lib/headings";
import { one } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { pageMetadata, formatDate } from "@/lib/content";
import { siteUrl } from "@/lib/content";
import { currentSite } from "@/lib/site";
import { stripTags } from "@/lib/text";
import ApplyForm from "@/components/site/ApplyForm";

async function loadJob(slug) {
  const job = await one("SELECT * FROM jobs WHERE site_id = $1 AND slug = $2", [(await currentSite()).id, slug]);
  if (!job) return null;
  if (job.status === "open") return { job, preview: false };
  if (await getUser()) return { job, preview: true };
  if (job.status === "closed") return { job, preview: false };
  return null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const r = await loadJob(slug);
  if (!r) return {};
  return pageMetadata({ title: `${r.job.title} | Careers at ${(await currentSite()).name}`, description: r.job.summary || stripTags(r.job.description_html).slice(0, 155), path: `/jobs/${r.job.slug}/`, noindex: r.job.status !== "open" });
}

export default async function JobPage({ params }) {
  const { slug } = await params;
  const r = await loadJob(slug);
  if (!r) notFound();
  const { job, preview } = r;
  const site = await currentSite();
  const open = job.status === "open";
  const ld = open ? {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description_html,
    datePosted: new Date(job.posted_at).toISOString().slice(0, 10),
    employmentType: { "Full-time": "FULL_TIME", "Part-time": "PART_TIME", Contract: "CONTRACTOR", Temporary: "TEMPORARY", Internship: "INTERN" }[job.employment_type] || "OTHER",
    hiringOrganization: { "@type": "Organization", name: site.name, sameAs: await siteUrl() },
    ...(job.location_type === "Remote"
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "USA" } }
      : site.is_default
        ? { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", streetAddress: "2005 Prince Ave", addressLocality: "Athens", addressRegion: "GA", postalCode: "30606", addressCountry: "US" } } }
        : { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: job.location || "", addressCountry: "US" } } }),
  } : null;
  return (
    <main id="main">
      {preview ? <div className="cms-preview-bar">Preview ({job.status}). <a href={`/admin/jobs/${job.id}`}>Edit</a></div> : null}
      {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} /> : null}
      <section className="page-hero" style={{ paddingBottom: 32 }}>
        <div className="wrap">
          <div className="hero-text">
            <nav className="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/careers/">Careers</a></li><li aria-current="page">{job.title}</li></ol></nav>
            {job.department ? <span className="eyebrow">{job.department}</span> : null}
            <h1>{job.title}</h1>
            <p className="job-tags">
              <span>{job.location_type}{job.location ? ` · ${job.location}` : ""}</span>
              <span>{job.employment_type}</span>
              <span>Posted {formatDate(job.posted_at)}</span>
            </p>
          </div>
        </div>
      </section>
      <section style={{ paddingTop: 8 }}>
        <div className="wrap blog-layout">
          <div className="prose" dangerouslySetInnerHTML={{ __html: oneH1(job.description_html, 0) }} />
          <aside className="blog-aside" id="apply">
            <div className="side-card">
              {!open ? (
                <><h3>This role is closed</h3><p className="muted">See <a href="/careers/">current openings</a>.</p></>
              ) : job.apply_method === "link" && job.apply_url ? (
                <><h3>Apply for this role</h3><a className="btn btn-primary btn-block" href={job.apply_url} target="_blank" rel="noopener">Apply now</a></>
              ) : (
                <><h3>Apply for this role</h3><ApplyForm slug={job.slug} company={site.name} /></>
              )}
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}

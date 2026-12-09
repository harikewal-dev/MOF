import { currentSiteId, currentSite } from "@/lib/site";
import { many } from "@/lib/db";
import { pageMetadata } from "@/lib/content";

export async function generateMetadata() {
  const site = await currentSite();
  if (!site.is_default) return pageMetadata({ title: `Careers | ${site.name}`, description: `Open roles at ${site.name}.`, path: "/careers/" });
  return pageMetadata({ title: "Careers at Medical Office Force | Remote and Athens, GA Jobs", description: "Open roles at Medical Office Force: care managers, billing, contact center, IT and sales. Remote, hybrid and on-site positions.", path: "/careers/" });
}

export default async function Careers() {
  const site = await currentSite();
  const mof = site.is_default;
  const jobs = await many("SELECT * FROM jobs WHERE site_id = $1 AND status = 'open' ORDER BY posted_at DESC, id DESC", [site.id]);
  const depts = [...new Set(jobs.map((j) => j.department).filter(Boolean))];
  return (
    <main id="main">
      <section className="page-hero" style={{ paddingBottom: 32 }}>
        <div className="wrap">
          <div className="hero-text">
            <nav className="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Careers</li></ol></nav>
            <span className="eyebrow">Careers</span>
            <h1>{mof ? "Work with a physician-led team" : `Work at ${site.name}`}</h1>
            <p className="lead">{mof ? "Help independent practices get paid, answer every patient call and run care programs. " : ""}{jobs.length ? `${jobs.length} open ${jobs.length === 1 ? "role" : "roles"}.` : ""}</p>
          </div>
        </div>
      </section>
      <section style={{ paddingTop: 8 }}>
        <div className="wrap">
          {jobs.length === 0 ? (
            <div className="side-card"><h3>No open roles right now</h3><p className="muted">We post new roles here first.{mof ? <> You can also email your CV to <a href="mailto:contact@medicalofficeforce.com">contact@medicalofficeforce.com</a>.</> : null}</p></div>
          ) : (
            <>
              {depts.length > 1 ? <p className="muted">Teams hiring: {depts.join(", ")}</p> : null}
              <div className="job-list">
                {jobs.map((j) => (
                  <article className="job-card" key={j.id}>
                    <div>
                      <h2><a href={`/jobs/${j.slug}/`}>{j.title}</a></h2>
                      <p className="job-tags">
                        {j.department ? <span>{j.department}</span> : null}
                        <span>{j.location_type}{j.location ? ` · ${j.location}` : ""}</span>
                        <span>{j.employment_type}</span>
                      </p>
                      {j.summary ? <p className="muted">{j.summary}</p> : null}
                    </div>
                    <a className="btn btn-primary" href={`/jobs/${j.slug}/`}>View and apply</a>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

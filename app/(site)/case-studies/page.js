import { notFound } from "next/navigation";
import { getSetting } from "@/lib/settings";
import { pageMetadata } from "@/lib/content";
import { caseStudyCard, testimonialCard } from "@/lib/proof";

export const dynamic = "force-dynamic";

async function load() {
  const proof = await getSetting("proof").catch(() => null);
  return { proof, cases: (proof?.caseStudies || []).filter((c) => c.published && c.title) };
}

export async function generateMetadata() {
  const { cases } = await load();
  if (!cases.length) return {};
  return pageMetadata({ title: "Case Studies | Medical Office Force", description: "How independent practices improved collections, cut denials and grew care programs with Medical Office Force.", path: "/case-studies/" });
}

/** All published case studies. The page exists only once at least one is published. */
export default async function CaseStudies() {
  const { proof, cases } = await load();
  if (!cases.length) notFound();
  const tms = (proof.testimonials || []).filter((t) => t.quote && !t.hidden);
  return (
    <main id="main">
      <section className="page-hero"><div className="wrap"><p className="eyebrow">Case studies</p><h1>Results from practices like yours</h1><p className="lead">Real independent practices, the problem they had, what we did and what changed.</p></div></section>
      <section><div className="wrap"><div className="cs-grid" dangerouslySetInnerHTML={{ __html: cases.map(caseStudyCard).join("") }} /></div></section>
      {tms.length ? <section className="proof"><div className="wrap"><div className="proof-head"><h2>What our partners say</h2></div><div className="tm-grid" dangerouslySetInnerHTML={{ __html: tms.map(testimonialCard).join("") }} /></div></section> : null}
      <section><div className="wrap" style={{ textAlign: "center" }}><h2>See what we can do for your practice</h2><p><a className="btn btn-primary" href="/request-a-demo/">Book a free demo</a></p></div></section>
    </main>
  );
}

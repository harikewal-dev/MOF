import { requireSite, hasRole, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";
import { normalizePost, missingForPublish } from "@/lib/posts";
import { contentHash, reviewRequired, reviewerName, logSignoff } from "@/lib/review";

export const GET = handler(async (request, { params }) => {
  const { site, user } = await requireSite(request, "editor");
  const { id } = await params;
  const post = await one("SELECT * FROM posts WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!post) throw new HttpError(404, "Post not found.");
  const review = {
    required: await reviewRequired(site.id), ai: !!post.ai_content,
    signedOff: !!post.med_review_hash && post.med_review_hash === postHash(post),
    reviewedBy: post.med_reviewed_by, reviewedAt: post.med_reviewed_at, note: post.med_review_note, canSignOff: !!user.is_reviewer,
  };
  return json({ post, review });
});

const postHash = (p) => contentHash(p.title, p.body_format, p.body_markdown, p.body_html);

/** action: save | submit (for review) | publish | unpublish | reject */
export const PUT = handler(async (request, { params }) => {
  const { user, site } = await requireSite(request, "editor");
  const { id } = await params;
  const b = await body(request);
  const cur = await one("SELECT * FROM posts WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!cur) throw new HttpError(404, "Post not found.");
  const canPublish = hasRole(user, "publisher");
  const action = b.action || "save";
  if (cur.status === "published" && !canPublish) throw new HttpError(403, "This post is live. Ask a publisher to edit or unpublish it.");
  if (["publish", "unpublish", "reject"].includes(action) && !canPublish) throw new HttpError(403, "Only publishers and admins can approve or unpublish posts.");

  const p = normalizePost(b, cur);
  let status = cur.status;
  let publishedAt = p.published_at;
  let reviewedBy = cur.reviewed_by;
  if (action === "submit") status = "pending";
  if (action === "reject") status = "draft";
  if (action === "unpublish") status = "draft";
  if (action === "publish") {
    const miss = missingForPublish(p);
    if (miss.length) throw new HttpError(400, "Before publishing, add: " + miss.join(", ") + ".");
    status = "published";
    publishedAt = publishedAt || new Date();
    reviewedBy = user.email;
  }
  if (action === "save" && cur.status === "published") status = "published";

  // AI-written or AI-revised posts need a clinician's sign-off of this exact text before they are live.
  const ai = !!cur.ai_content || !!b.ai_applied;
  let med = { hash: cur.med_review_hash, by: cur.med_reviewed_by, at: cur.med_reviewed_at, note: cur.med_review_note };
  if (b.signoff) {
    if (!user.is_reviewer) throw new HttpError(403, "Only a clinician reviewer can sign off. An admin can mark reviewers under Users.");
    med = { hash: postHash(p), by: reviewerName(user), at: new Date(), note: String(b.review_note || "").trim().slice(0, 500) };
  }
  if (status === "published" && ai && med.hash !== postHash(p) && (await reviewRequired(site.id))) {
    throw new HttpError(409, cur.status === "published"
      ? "Claude wrote or changed this post, so these changes need a clinician reviewer's sign-off before they go live. Ask a reviewer to open the post and sign off, or unpublish it first."
      : "Claude wrote or changed this post, so a clinician reviewer must sign off before it is published. A reviewer can tick the sign-off box and publish.");
  }
  if (p.slug !== cur.slug && await one("SELECT 1 FROM posts WHERE site_id = $3 AND slug = $1 AND id <> $2", [p.slug, id, site.id])) throw new HttpError(409, "Another post already uses that URL slug.");

  await query(
    `UPDATE posts SET slug=$2, title=$3, excerpt=$4, body_format=$5, body_markdown=$6, body_html=$7, featured_image=$8, featured_alt=$9,
       author_name=$10, categories=$11, tags=$12, meta_title=$13, meta_description=$14, status=$15, published_at=$16, reviewed_by=$17, updated_at=now(),
       ai_content=$18, med_review_hash=$19, med_reviewed_by=$20, med_reviewed_at=$21, med_review_note=$22
     WHERE id=$1`,
    [id, p.slug, p.title, p.excerpt, p.body_format, p.body_markdown, p.body_html, p.featured_image, p.featured_alt, p.author_name,
     p.categories, p.tags, p.meta_title, p.meta_description, status, publishedAt, reviewedBy, ai, med.hash, med.by, med.at, med.note || ""]
  );
  if (b.signoff) await logSignoff(user, site.id, "posts", id, request.headers.get("x-forwarded-for")?.split(",")[0]?.trim());
  if (cur.status === "published" && p.slug !== cur.slug) {
    await query("INSERT INTO redirects (source, destination, site_id) VALUES ($1,$2,$3) ON CONFLICT (site_id, source) DO UPDATE SET destination = EXCLUDED.destination", [`/${cur.slug}`, `/${p.slug}/`, site.id]);
  }
  return json({ ok: true, status, slug: p.slug });
});

export const DELETE = handler(async (request, { params }) => {
  const { user, site } = await requireSite(request, "editor");
  const { id } = await params;
  const cur = await one("SELECT status FROM posts WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (cur?.status === "published" && !hasRole(user, "publisher")) throw new HttpError(403, "Only publishers can delete live posts.");
  await query("DELETE FROM posts WHERE id = $1 AND site_id = $2", [id, site.id]);
  return json({ ok: true });
});

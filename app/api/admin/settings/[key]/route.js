import { requireSite, isTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { getSetting, setSetting } from "@/lib/settings";
import { encrypt } from "@/lib/crypto";
import { getAIConfig, DEFAULT_MODEL } from "@/lib/claude";
import { blobEnabled } from "@/lib/blob";
import { getMondayConfig } from "@/lib/monday";

const KEYS = ["tracking", "seo", "ai", "monday", "daisy", "guide", "proof", "branding", "compliance"];

export const GET = handler(async (request, { params }) => {
  const { user, site } = await requireSite(request, "admin");
  const { key } = await params;
  if (!KEYS.includes(key)) throw new HttpError(404, "Unknown setting.");
  if (key === "ai" && !isTeam(user)) throw new HttpError(403, "Only the Medical Office Force team manages the Claude connection.");
  const value = await getSetting(key, site.id);
  const env = { blob: blobEnabled(), indexable: site.is_default ? process.env.SITE_INDEXABLE === "true" : site.status === "live", siteUrl: site.is_default ? process.env.SITE_URL || "" : site.domains?.[0] ? `https://${site.domains[0]}` : "", site: { id: site.id, name: site.name, isDefault: site.is_default } };
  if (key === "monday") {
    const m = await getMondayConfig(site.id);
    return json({ value: { boardId: value.boardId || process.env.MONDAY_BOARD_ID || "", groupId: value.groupId || "", statusLabel: value.statusLabel || "New", connected: m.enabled, tokenSource: m.source } });
  }
  if (key === "ai") {
    const cfg = await getAIConfig();
    return json({ value: { provider: cfg.provider, model: cfg.provider === "bedrock" ? cfg.model : value.model || "", connected: cfg.connected, keySource: cfg.keySource, defaultModel: DEFAULT_MODEL }, env });
  }
  return json({ value, env });
});

export const PUT = handler(async (request, { params }) => {
  const { user, site } = await requireSite(request, "admin");
  const { key } = await params;
  if (!KEYS.includes(key)) throw new HttpError(404, "Unknown setting.");
  if (key === "ai" && !isTeam(user)) throw new HttpError(403, "Only the Medical Office Force team manages the Claude connection.");
  const b = await body(request);
  const cur = await getSetting(key, site.id);
  if (key === "monday") {
    const next = { ...cur, boardId: String(b.boardId || "").replace(/\D/g, ""), groupId: String(b.groupId || "").replace(/[^A-Za-z0-9_]/g, ""), statusLabel: String(b.statusLabel || "New").slice(0, 40) };
    if (b.disconnect) next.tokenEnc = "";
    else if (b.token) next.tokenEnc = encrypt(String(b.token).trim());
    if (next.boardId && !/^\d+$/.test(next.boardId)) throw new HttpError(400, "The board ID is the number in the board's address.");
    await setSetting("monday", next, site.id);
    return json({ ok: true });
  }
  if (key === "proof") {
    const str = (v, n) => String(v ?? "").trim().slice(0, n);
    const url = (v) => { const u = str(v, 600); return /^(https:\/\/|\/)/.test(u) ? u : ""; };
    const testimonials = (Array.isArray(b.testimonials) ? b.testimonials : []).slice(0, 24).map((t) => ({
      name: str(t?.name, 120), role: str(t?.role, 200), quote: str(t?.quote, 1200), photo: url(t?.photo),
      profileUrl: url(t?.profileUrl), profileLabel: str(t?.profileLabel, 40), tags: str(t?.tags, 60), hidden: !!t?.hidden,
    })).filter((t) => t.name && t.quote);
    const caseStudies = (Array.isArray(b.caseStudies) ? b.caseStudies : []).slice(0, 24).map((c) => ({
      title: str(c?.title, 160), practiceType: str(c?.practiceType, 80), location: str(c?.location, 80), services: str(c?.services, 80),
      challenge: str(c?.challenge, 700), solution: str(c?.solution, 700), quote: str(c?.quote, 500), quoteBy: str(c?.quoteBy, 120),
      period: str(c?.period, 200), tags: str(c?.tags, 60), published: !!c?.published,
      results: (Array.isArray(c?.results) ? c.results : []).slice(0, 3).map((r) => ({ value: str(r?.value, 20), label: str(r?.label, 80) })),
    })).filter((c) => c.title);
    for (const c of caseStudies) {
      if (c.published && !c.results.some((r) => r.value && r.label)) throw new HttpError(400, `"${c.title}": add at least one result (for example 32% / fewer denials) before publishing.`);
    }
    await setSetting("proof", { heading: str(b.heading, 120), intro: str(b.intro, 300), testimonials, caseStudies }, site.id);
    return json({ ok: true });
  }
  if (key === "guide") {
    const okUrl = (u) => /^(\/|https:\/\/|#talk-to-daisy$)/.test(u);
    const str = (v, n) => String(v ?? "").trim().slice(0, n);
    const groups = (Array.isArray(b.groups) ? b.groups : []).slice(0, 8).map((g) => ({
      icon: str(g?.icon, 20) || "chat",
      label: str(g?.label, 60),
      blurb: str(g?.blurb, 80),
      url: str(g?.url, 300),
      items: (Array.isArray(g?.items) ? g.items : []).slice(0, 12)
        .map((i) => ({ label: str(i?.label, 80), blurb: str(i?.blurb, 100), url: str(i?.url, 300) }))
        .filter((i) => i.label && i.url),
    })).filter((g) => g.label);
    for (const g of groups) {
      if (!g.url && !g.items.length) throw new HttpError(400, `"${g.label}" needs a link or at least one service.`);
      const bad = [g, ...g.items].find((x) => x.url && !okUrl(x.url));
      if (bad) throw new HttpError(400, `"${bad.label}": a link must start with / (a page on this site), https:// or be #talk-to-daisy.`);
    }
    await setSetting("guide", {
      enabled: !!b.enabled,
      greeting: str(b.greeting, 120),
      subtitle: str(b.subtitle, 200),
      skipLabel: str(b.skipLabel, 60),
      trustLine: str(b.trustLine, 120),
      delaySeconds: Math.min(60, Math.max(0, Number(b.delaySeconds) || 0)),
      hideOn: str(b.hideOn, 1000),
      groups,
    }, site.id);
    return json({ ok: true });
  }
  if (key === "daisy") {
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const publicKey = String(b.publicKey || "").trim().toLowerCase();
    const assistantId = String(b.assistantId || "").trim().toLowerCase();
    if (!UUID.test(publicKey)) throw new HttpError(400, "The Vapi public key must look like 1a2b3c4d-1a2b-1a2b-1a2b-1a2b3c4d5e6f.");
    if (!UUID.test(assistantId)) throw new HttpError(400, "The Daisy assistant ID must look like 1a2b3c4d-1a2b-1a2b-1a2b-1a2b3c4d5e6f.");
    await setSetting("daisy", { ...cur, enabled: !!b.enabled, publicKey, assistantId, supportPhone: String(b.supportPhone || "").slice(0, 30) }, site.id);
    return json({ ok: true });
  }
  if (key === "compliance") {
    if (!isTeam(user)) throw new HttpError(403, "Only the Medical Office Force team changes compliance rules.");
    await setSetting("compliance", { medicalReview: b.medicalReview !== false }, site.id);
    return json({ ok: true });
  }
  if (key === "branding") {
    const favicon = String(b.favicon || "").trim().slice(0, 1000);
    if (favicon && !/^(https:\/\/|\/)[^\s"'<>]+$/i.test(favicon)) throw new HttpError(400, "The site icon must be an image address starting with https:// or /.");
    if (favicon && !/\.(png|svg|ico|webp|jpe?g|gif)(\?.*)?$/i.test(favicon)) throw new HttpError(400, "Use a PNG, SVG or ICO image for the site icon.");
    await setSetting("branding", { ...cur, favicon }, site.id);
    return json({ ok: true });
  }
  if (key === "ai") {
    const next = { ...cur, model: String(b.model || "").trim().slice(0, 80) };
    if (b.disconnect) next.apiKeyEnc = "";
    else if (b.apiKey) {
      if (!/^sk-ant-/.test(String(b.apiKey).trim())) throw new HttpError(400, "That does not look like an Anthropic API key (it should start with sk-ant-).");
      next.apiKeyEnc = encrypt(String(b.apiKey).trim());
    }
    await setSetting("ai", next);
    return json({ ok: true });
  }
  const clean = {};
  for (const k of Object.keys(cur)) if (b[k] !== undefined) clean[k] = typeof cur[k] === "boolean" ? !!b[k] : String(b[k]).slice(0, 20000);
  if (key === "tracking" && !isTeam(user)) { clean.headHtml = cur.headHtml; clean.bodyHtml = cur.bodyHtml; }
  await setSetting(key, { ...cur, ...clean }, site.id);
  return json({ ok: true });
});

// Exports each redesigned page as ONE self-contained block of HTML that can be pasted into a "custom HTML"
// block of another CMS (for example the staging CMS) and look the same as on this site.
//
//   node scripts/export-embed.mjs [base URL of a running copy of this site, default http://localhost:3100]
//
// What goes into each file:
//   - the page body exactly as this site renders it (testimonials filled in, links normalised)
//   - only the CSS that page uses, locked to a wrapper (#mof-embed) with ID strength, plus a reset, so the
//     host site's own styles cannot change it; rem units turned into px so a different root font size has no effect
//   - every icon built in as a data URI (no cross-site requests), images and files as full addresses
//   - the Google fonts link
//   - the page's script (calculators, animations, booking form). The booking form sends to this site's
//     /api/submit-demo, which accepts the staging CMS's address (lib/embed-cors.js).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import prefixer from "postcss-prefix-selector";
import { PurgeCSS } from "purgecss";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.argv[2] || "http://localhost:3100").replace(/\/$/, "");
const SITE = "https://mof-eta.vercel.app"; // where images, icons and the form endpoint live
const WRAP = "mof-embed";
const P = `#${WRAP}#${WRAP}`; // doubled ID: beats host rules written with one ID (e.g. #content p)
const OUT = path.join(root, "exports", "embed");

const PAGES = [
  { file: "homepage", path: "/", title: "Homepage" },
  { file: "ai-receptionist", path: process.env.EMBED_AI_PATH || "/ai-voice-agent-for-healthcare-copy/", title: "AI receptionist" },
  { file: "revenue-cycle-management", path: process.env.EMBED_RCM_PATH || "/revenue-cycle-management-copy/", title: "Revenue cycle management" },
  { file: "practice-growth", path: process.env.EMBED_GROWTH_PATH || "/digital-marketing-solutions-copy/", title: "Practice growth" },
  { file: "virtual-assistant", path: process.env.EMBED_VA_PATH || "/virtual-staffing-solutions-copy/", title: "Virtual assistant" },
];

const assets = path.join(root, "public", "assets");
const CSS = ["site.css", "cms.css", "ui.css"].map((f) => fs.readFileSync(path.join(assets, f), "utf8")).join("\n");
const SITE_JS = fs.readFileSync(path.join(assets, "site.js"), "utf8");
const FONTS = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@500;600;700&family=Inter+Tight:wght@500;600;700;800&display=swap";

/* ---------- page body ---------- */
async function pageBody(p) {
  const res = await fetch(BASE + p.path, { headers: p.cookie ? { cookie: p.cookie } : {} });
  if (!res.ok) throw new Error(`${p.path}: HTTP ${res.status}`);
  const html = await res.text();
  const start = html.indexOf('<main id="main">');
  const end = html.lastIndexOf("</main>");
  if (start < 0 || end < start) throw new Error(`${p.path}: no <main> found`);
  let body = html.slice(start + '<main id="main">'.length, end).trim();
  if (/cms-preview-bar/.test(body)) body = body.replace(/<div class="cms-preview-bar">[\s\S]*?<\/div>/, "");
  // Images, media and files load from this site; page links stay relative so they follow the host site.
  body = body
    .replace(/\b(src|poster)="\/(?!\/)/g, `$1="${SITE}/`)
    .replace(/\bsrcset="([^"]+)"/g, (m, v) => `srcset="${v.replace(/(^|,\s*)\/(?!\/)/g, `$1${SITE}/`)}"`)
    .replace(/\bhref="\/(assets|uploads|api)\//g, `href="${SITE}/$1/`)
    .replace(/url\((['"]?)\/(?!\/)/g, `url($1${SITE}/`)
    .replace(/(\d*\.?\d+)rem\b/g, (m, n) => `${+(n * 16).toFixed(2)}px`);
  return body;
}

/* ---------- CSS ---------- */
const iconData = (name) => {
  const f = path.join(assets, "icons", name);
  if (!fs.existsSync(f)) return null;
  const svg = fs.readFileSync(f, "utf8").replace(/\s+/g, " ").trim();
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27").replace(/\(/g, "%28").replace(/\)/g, "%29")}")`;
};
const RESET = `${P}{display:block;width:100%;margin:0;padding:0;border:0;float:none;text-align:left;letter-spacing:normal;word-spacing:normal;text-transform:none;font-style:normal;text-shadow:none;text-indent:0;white-space:normal;box-sizing:border-box}
${P} :where(div,section,nav,article,aside,header,footer,main,figure,figcaption,blockquote,h1,h2,h3,h4,h5,h6,p,ul,ol,li,dl,dt,dd,a,span,b,strong,em,i,small,sup,button,input,select,option,textarea,label,fieldset,legend,table,caption,thead,tbody,tfoot,tr,th,td,details,summary,form,hr,code,time,mark,abbr,address){all:revert;box-sizing:border-box}
${P} :where(a){color:inherit}
${P} :where(img,svg,picture,video,iframe){border:0;filter:none;box-shadow:none;margin:0;padding:0;opacity:1;float:none;border-radius:0;outline:0;max-width:none;min-width:0;max-height:none;vertical-align:baseline;background:none;transform:none;object-fit:fill}
${P} [hidden]{display:none!important}
`;

async function pageCss(body) {
  const [purged] = await new PurgeCSS().purge({
    content: [{ raw: body, extension: "html" }, { raw: SITE_JS, extension: "js" }],
    css: [{ raw: CSS }],
    keyframes: true,
    safelist: { standard: [/^is-/, /^has-/, "open", "show", "on", "active", "done", "err", "sel", "selected", "disabled", "neg", "ok", "html", "body"]},
  });
  let css = purged.css
    // icons as data URIs, other files as full addresses
    .replace(/url\((['"]?)\/assets\/icons\/([a-z0-9-]+\.svg)\1\)/g, (m, q, name) => iconData(name) || `url(${SITE}/assets/icons/${name})`)
    .replace(/url\((['"]?)\/(?!\/)/g, `url($1${SITE}/`)
    // a different root font size on the host must not resize anything
    .replace(/(\d*\.?\d+)rem\b/g, (m, n) => `${+(n * 16).toFixed(2)}px`);
  const out = await postcss([
    prefixer({
      prefix: P,
      transform(prefix, selector, prefixed) {
        const s = selector.trim();
        if (s === "html" || s === "body" || s === ":root") return prefix;
        if (/^(html|body)\b/.test(s)) {
          // rules that hang off the site's <body> classes (menu, floating button) do not apply here
          if (/^body[.:[]/.test(s)) return `${prefix} .mof-never`;
          return prefix + s.replace(/^(html|body)/, "");
        }
        return prefixed;
      },
    }),
  ]).process(css, { from: undefined });
  // the site's <body> spacing (room for its mobile call bar) is not part of the page
  return RESET + out.css + `\n${P}{margin:0;padding:0;min-height:0}`;
}

/* ---------- script ---------- */
function pageJs() {
  let js = SITE_JS.replace("initNav(); ", "").replace("initFloat();", "");
  if (/initNav\(\);|initFloat\(\);/.test(js)) throw new Error("site.js start() changed: update export-embed.mjs");
  return `window.MOF_INTEGRATION_CONFIG = window.MOF_INTEGRATION_CONFIG || { demoEndpoint: "${SITE}/api/submit-demo" };
if (!window.__mofEmbedLoaded) { window.__mofEmbedLoaded = true;
${js}
}`;
}

/* ---------- write ---------- */
fs.mkdirSync(OUT, { recursive: true });
const js = pageJs();
for (const p of PAGES) {
  const body = await pageBody(p);
  const css = await pageCss(body);
  const file = `<!-- Medical Office Force: ${p.title} page. Paste ALL of this into one custom HTML block. Made ${new Date().toISOString().slice(0, 10)} by scripts/export-embed.mjs; do not edit by hand. -->
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>
${css}
</style>
<div id="${WRAP}">
${body}
</div>
<script>
${js}
</script>
`;
  const dest = path.join(OUT, `${p.file}.html`);
  fs.writeFileSync(dest, file);
  console.log(`${p.file}.html  ${(file.length / 1024).toFixed(0)} KB (css ${(css.length / 1024).toFixed(0)} KB)`);
}

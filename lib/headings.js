/**
 * Keeps one main heading (H1) per page. Content pasted from WordPress or written in the editor sometimes
 * has its own <h1>; on a page that already has one, extra H1s become H2s (same text, correct outline).
 * keep = how many H1s to leave untouched (1 for CMS pages, 0 inside a blog post whose title is the H1).
 */
export function oneH1(html, keep = 1) {
  if (!html || html.indexOf("<h1") < 0) return html;
  let seen = 0;
  return html.replace(/<h1(\s[^>]*)?>([\s\S]*?)<\/h1>/gi, (m, attrs = "", inner) => {
    seen += 1;
    return seen <= keep ? m : `<h2${attrs}>${inner}</h2>`;
  });
}

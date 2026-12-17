/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Same URL style as the WordPress site (/about-us/), so every indexed address stays exactly the same.
  trailingSlash: true,
  // proxy.js adds the slash to page addresses only, so form and dashboard calls to /api/... are never redirected.
  skipTrailingSlashRedirect: true,
  skipProxyUrlNormalize: true,
  images: { unoptimized: true },
  async redirects() {
    return [
      // WordPress (Yoast) sitemap addresses that Google already knows about.
      { source: "/sitemap_index.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/:kind(post|page|category|author|awsm_job_openings)-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/wp-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      // WordPress archive and system addresses.
      { source: "/author/:name", destination: "/blog/", permanent: true },
      { source: "/blog/page/:n", destination: "/blog/?page=:n", permanent: true },
      { source: "/page/:n", destination: "/blog/?page=:n", permanent: true },
      { source: "/category/:cat/page/:n", destination: "/category/:cat/?page=:n", permanent: true },
      { source: "/category/:cat/feed", destination: "/feed/", permanent: true },
      { source: "/:slug/feed", destination: "/feed/", permanent: true },
      { source: "/comments/feed", destination: "/feed/", permanent: true },
      { source: "/tag/:tag", destination: "/blog/", permanent: true },
      { source: "/wp-admin", destination: "/admin/", permanent: false },
      { source: "/wp-admin/:path*", destination: "/admin/", permanent: false },
      { source: "/wp-login.php", destination: "/admin/login/", permanent: false },
    ];
  },
  async headers() {
    return [
      // The font may be used by copies of our pages pasted into other sites (scripts/export-embed.mjs).
      { source: "/assets/fonts/:file*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }, { key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Lets the website importer recognise this platform, so it never copies a site from itself.
          { key: "X-MOF-Platform", value: "1" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Microphone is allowed for this site only, for the "Talk to MOF AI" voice widget.
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        ],
      },
    ];
  },
};
export default nextConfig;

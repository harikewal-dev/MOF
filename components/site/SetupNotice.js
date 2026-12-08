/** Shown instead of a crash when the deployment is missing its database or secrets. */
export function missingSetup() {
  const miss = [];
  if (!process.env.DATABASE_URL) miss.push("DATABASE_URL (connect a Neon Postgres database under Storage)");
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) miss.push("SESSION_SECRET (any random text, 32+ characters)");
  return miss;
}

export default function SetupNotice({ missing }) {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "10vh auto", padding: 24, lineHeight: 1.6 }}>
      <h1 style={{ fontSize: 24 }}>This site is not set up yet</h1>
      <p>The deployment is missing these settings:</p>
      <ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
      <p>In Vercel, open the project → <b>Storage</b> to connect a Neon database, and <b>Settings → Environment Variables</b> for the rest. Also add ADMIN_EMAIL, ADMIN_PASSWORD and SITE_URL, then <b>Redeploy</b>. The redeploy creates the tables and loads the pages.</p>
    </main>
  );
}

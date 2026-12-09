# Medical Office Force website + dashboard

Next.js 16 (App Router) site built from the MOF staging template, with a built-in dashboard at **/admin** for pages, blog, jobs, menus, redirects, leads and Claude AI.

## What is included

| Area | Where | Notes |
|---|---|---|
| 36 template pages + Privacy Policy, Developer API, Thank-you | `/about-us`, `/pricing`, … | Stored in the database, editable in **Dashboard → Pages** (HTML editor, live preview, version history). |
| Claude page editing | Dashboard → Pages → any page | Describe a change; Claude proposes new HTML; you preview, apply and save. Scripts and event handlers are stripped. |
| Blog | `/blog`, `/blog/[slug]` | Grid with category filter and pagination; article page with author, share links, prev/next, related posts, BlogPosting schema. |
| AI blog generator | Dashboard → New post | Topic, keywords, outline → full draft (title, slug, meta, headings, FAQ). Saved as **Draft**. |
| Approval workflow | Dashboard → Blog posts | Draft → Pending review → Published. Only **publisher** and **admin** roles can publish. Publishing checks title, slug, author, category, meta title/description, featured image. |
| Jobs | `/careers`, `/jobs/[slug]` | Open / Closed / Draft, department, Remote/Hybrid/On-site, employment type, rich description, built-in application form (CV upload) or external link. JobPosting schema for Google Jobs. |
| Applications | Dashboard → Applications | CVs, LinkedIn, status (new → hired). |
| Demo requests | `/request-a-demo/` form → Dashboard → Demo requests | Always saved in the database; also sent to Monday CRM and Jotform when their keys are set. CSV export. |
| Header & footer | Dashboard → Header & footer | Mega menu, dropdowns, links, top bar, footer columns, legal links. |
| Redirects | Dashboard → Redirects | 301/302, bulk paste, hit counts. Old WordPress addresses are pre-loaded. |
| WordPress import | Dashboard → Import from WordPress | Posts (with Yoast SEO, categories, author, featured image), job openings, any WP pages (legal pages pre-selected), and copying WordPress images to Vercel Blob. |
| Tracking | Dashboard → Settings → Tracking | GTM, GA4, Google Ads, Meta Pixel, Clarity, CookieYes, verification tags (Google, Facebook, Ahrefs), extra head/body code. Ad pixels are skipped on patient-facing paths you list. |
| SEO | automatic | Canonical URLs, Open Graph, `sitemap.xml`, `robots.txt`, Organization schema, noindex until launch. |
| Users | Dashboard → Users | Roles: admin, publisher, editor. |

## Deploy on Vercel (about 15 minutes)

1. Put this folder in a GitHub repository and import it in Vercel (**Add New → Project**). Framework: Next.js, no other settings.
2. In the Vercel project: **Storage → Create Database → Neon (Postgres)** and connect it to the project. This adds `DATABASE_URL`.
3. **Storage → Create → Blob** and connect it. This adds `BLOB_READ_WRITE_TOKEN` (needed for image/CV uploads and for copying WordPress images).
4. **Settings → Environment Variables**, add:
   - `SESSION_SECRET` – 32+ random characters (for example run `openssl rand -base64 48`).
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` – the first admin login.
   - `SITE_URL` – `https://www.medicalofficeforce.com` for Production; your `*.vercel.app` address for Preview.
   - `SITE_INDEXABLE` – leave unset or `false` until launch day.
   - Optional: `ANTHROPIC_API_KEY`, Monday and Jotform keys (see `.env.example`).
5. **Deploy.** The build creates the tables, loads the pages and redirects, and creates the admin user. It never overwrites edits made in the dashboard.
6. Open `https://<your-project>.vercel.app/admin`, sign in, and change your password in **Users**.

## After the first deploy

1. **Settings → Claude AI**: paste the Anthropic API key, click **Test connection**, **Save**.
2. **Import from WordPress**: run 1 (posts), 2 (jobs), 3 (pages: legal pages are pre-ticked), then 4 (copy images). Keep the tab open while posts import in batches of 10.
3. **Job postings**: fill in department and location for imported roles.
4. **Settings → Tracking**: GTM `GTM-P89W89LC`, GA4 `G-HTMY53C3S8`, Google Ads `AW-482097239`, Clarity `wnc7u3vybr`, Meta Pixel ID, CookieYes script URL, and the three verification values from the live site. Paste the Vapi widget code from WPCode's footer into "Extra code before </body>" if you still use it.
5. Successful demo requests push `demo_submitted` to the dataLayer (and `generate_lead` to gtag, `Lead` to Meta). Use that event as the conversion trigger in GTM.

## Launch day

1. In Vercel → Domains, add `www.medicalofficeforce.com` and `medicalofficeforce.com` to the project. Change only the website DNS records (A/CNAME) Vercel shows you; leave MX, SPF and DKIM records alone.
2. Set `SITE_INDEXABLE=true` for the **Production** environment and redeploy. robots.txt then allows crawling and the noindex tags disappear.
3. In Google Search Console, submit `https://www.medicalofficeforce.com/sitemap.xml`.
4. Check **Redirects** hit counts over the next weeks for old addresses you missed.

Blog posts move from `/<slug>/` (WordPress) to `/blog/<slug>`. The importer adds a 301 redirect for every post, so links and rankings carry over.

## Run locally

```bash
cp .env.example .env.local   # fill in DATABASE_URL, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run setup                # creates tables and seeds pages
npm run dev                  # http://localhost:3000 and /admin
```

## Notes

- Vercel's Hobby plan is for non-commercial use; a business site needs Vercel Pro. Long Claude requests (blog drafts) can take 30–90 seconds; routes allow up to 300 seconds.
- Do not paste patient information into Claude prompts or the demo form; the forms say so.
- Page HTML cannot contain `<script>` tags (removed on save). Third-party tags go in Settings → Tracking.
- Code map: `app/(site)` public pages, `app/admin` dashboard, `app/api` endpoints, `lib` database/auth/Claude/WordPress helpers, `db/schema.sql` tables, `content/` seed pages and menus, `public/assets` the template's CSS, JS and illustrations.

## monday.com CRM

Dashboard → Settings → **monday.com CRM**: paste an API token (monday.com → profile picture → Developers → My access tokens) and the board ID (the number after `/boards/` in the board's address). Columns are matched by name: Email, Phone, Practice, Service, Specialty, Monthly collections, Providers, Current billing, Billing plan, Role, Preferred time, Challenges, Notes, Source page, Date received, Status. Use **Check board** to see the matching and **Send a test lead** before saving. Failed sends can be retried from Demo requests.

## Multiple websites

One dashboard runs several websites. Medical Office Force is site 1 (the main site); its addresses and content are unchanged.

- **Sites** (MOF team only): create a site with its own design, the MOF design, or a copy of the MOF pages; set its domains and status (draft → live → archived).
- Each site has its own pages, blog, jobs, leads, files, redirects, testimonials and settings (tracking, monday.com board, search engines). The Claude connection is shared.
- The public site is chosen by the address it is opened on. Unknown addresses (vercel.app, localhost) show MOF. `/admin` on a client domain redirects to the MOF dashboard.
- **Preview** shows a draft site on the dashboard address to signed-in users with access. Tracking and code snippets never run in a preview.
- **Design** (sites with their own design): stylesheet, header and footer HTML, fonts, favicon. Code snippets are for the MOF team only.
- **Users**: team members (all sites) or client logins limited to chosen sites. Client admins manage their own site only; they can't see other sites, users or the Claude connection.
- Going live: add the domain on the site, add it in Vercel → Project → Domains, set the DNS records at the registrar, then set the site to Live.

### Building and hosting client websites

- **Build a website with AI** (Websites → ✦ Build a website with AI): describe the business, review Claude's plan (pages, colors, fonts), then Claude writes the design and every page, one step at a time. Only facts from the brief are used; missing details appear as [Add: …] placeholders.
- **Contact forms** on any site post to `/api/contact` (no JavaScript needed). Leads land in that site's Leads list and its monday.com board.
- **Domains**: Settings → Hosting (team) stores a Vercel access token and the project name (or set `VERCEL_API_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID`). Then Websites → Connect domain adds the domain and its www/bare redirect to Vercel and shows the exact DNS records to set at the registrar, with a live status check.
- **Design** → "Ask Claude to change the design" revises a site's stylesheet, header and footer from a sentence.

### Importing existing websites

Websites → **Import an existing website** copies a site exactly as it is (built for WordPress/Elementor sites): every page in
its sitemap at the same address, with its stylesheets, scripts, images and fonts copied into storage and served at the same
paths (`/wp-content/…`, `/wp-includes/…`). Forms are pointed at `/api/contact`, so messages arrive in the site's Leads.
Imported pages are served whole by `/api/snapshot` (through `proxy.js`) on the site's own domain; previews on the dashboard
address run sandboxed with scripts off.

### Production on AWS

See **docs/AWS-DEPLOY.md** (ECS Fargate, RDS, S3 + CloudFront, Amazon Bedrock, ACM certificates on the load balancer, HIPAA checklist).
Switches: `AI_PROVIDER=bedrock`, `HOSTING_PROVIDER=aws`, `S3_BUCKET`, `DATABASE_SSL=require`. Build with the `Dockerfile`.

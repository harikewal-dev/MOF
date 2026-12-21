# MOF CMS staging on AWS — setup in 6 steps

Replaces the app behind `cms-admin-staging.medicalofficeforce.com` with the new MOF CMS (today on Vercel at
mof-eta.vercel.app). Same address, AI through Amazon Bedrock, automatic deploys from GitHub, one-click rollback.

Everything is created by one CloudFormation stack: [`staging-stack.yaml`](./staging-stack.yaml)
(ECR, S3 + CloudFront for files, RDS PostgreSQL 16, Secrets Manager, IAM roles incl. Bedrock and the GitHub deploy role,
ALB, ECS Fargate). Work in the **same region as the current staging** (CloudFront → distribution `d12uioqqxp3bad` →
Origins shows it), where Bedrock access is already on.

## 1. Before you start (10 min)

- [ ] **AWS Artifact → Agreements**: the AWS Business Associate Addendum is accepted.
- [ ] **Bedrock → Model access**: Claude Haiku 5.5 is enabled in this region.
- [ ] **VPC**: note the VPC ID, two public subnets, two private subnets that route out through a NAT gateway.
- [ ] **VPC → Managed prefix lists**: note the ID of `com.amazonaws.global.cloudfront.origin-facing` (`pl-…`).
- [ ] **Postgres version of the Vercel database**: Neon console (or any SQL client) on the Vercel `DATABASE_URL` →
      `SHOW server_version;`. Use the same major version (16 or 17) for the stack's `PostgresVersion`.
- [ ] **ACM (this region)**: request a certificate for `cms-admin-staging.medicalofficeforce.com`, DNS validation.
      Add the CNAME it shows at GoDaddy; wait for **Issued**. Note its ARN.

## 2. Create the stack (about 20 min, mostly RDS)

CloudFormation → Create stack → Upload `deploy/aws/staging-stack.yaml` → stack name `mof-cms-staging` → fill in the
values from step 1 (other fields have defaults). Tick "I acknowledge that AWS CloudFormation might create IAM resources
with custom names". Set **CreateGithubOidcProvider = false** if IAM → Identity providers already lists
`token.actions.githubusercontent.com`.

When it shows **CREATE_COMPLETE**, keep the **Outputs** tab open.

## 3. Fill the app secret (5 min)

Secrets Manager → `mof-cms-staging` → Retrieve secret value → Edit. Replace each value:

| Key | Value |
|---|---|
| `DATABASE_URL` | `postgres://mofadmin:<password>@<DatabaseEndpoint>:5432/mof` — password from secret `mof-cms-staging-db`, endpoint from Outputs |
| `SESSION_SECRET` | A new value: run `openssl rand -base64 48` in CloudShell and paste the result. (Vercel stores the old one as Sensitive, so it can't be copied.) Logins keep working; everyone signs in once; if Settings → monday.com shows disconnected, re-enter the token there once. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Sent to you privately |
| `MONDAY_API_TOKEN`, `MONDAY_BOARD_ID` | Sent to you privately (leave empty if not given) |

## 4. Turn on automatic deploys (5 min)

GitHub → `harikewal-dev/MOF` → Settings → Environments → **New environment** `staging`.
Then Settings → Secrets and variables → Actions → **Variables** → add:

| Variable | Value |
|---|---|
| `AWS_REGION` | the region, e.g. `us-east-1` |
| `AWS_DEPLOY_ROLE_ARN` | Output `DeployRoleArn` |
| `ECR_REPOSITORY` | `mof-cms` |
| `ECS_CLUSTER` | `mof-cms` |
| `ECS_SERVICE` | `mof-cms-staging` |
| `AWS_DEPLOY_ENABLED` | `true` |

Actions → **Deploy to AWS** → Run workflow. It builds the image, pushes it to ECR and updates the service
(still 0 tasks). From now on every push to `main` deploys.

## 5. Copy the content from Vercel (about 30 min)

Agree a time with the MOF team: **no edits on mof-eta.vercel.app/admin from now until the switch.**

**Database, easiest way** — the MOF admin downloads it from the dashboard: Settings → **Database copy** →
Download database copy (`mof-database-YYYY-MM-DD.sql`, all tables, logins and settings). Upload that file to
CloudShell (Actions → Upload file) in the VPC environment below, then:

```bash
sudo dnf install -y postgresql16
psql "<DATABASE_URL from step 3>" -v ON_ERROR_STOP=1 -f mof-database-YYYY-MM-DD.sql
rm mof-database-YYYY-MM-DD.sql
```

It loads into the empty RDS database in one go (tables, data, row numbering) and works for Postgres 16 or 17.

**Database, alternative with pg_dump** — CloudShell → Actions → Create VPC environment (VPC from step 1, a private subnet, security group =
Output `AppSecurityGroup`):

```bash
# Client = the same major version as the databases (16 or 17)
sudo dnf install -y postgresql16          # or postgresql17
# Vercel/Neon: use the DIRECT address (host without "-pooler"), with ?sslmode=require
pg_dump "<Vercel DATABASE_URL, direct>" --no-owner --no-privileges -Fc -f mof.dump
pg_restore --list mof.dump | grep -c "TABLE DATA"     # how many tables were copied out
pg_restore --no-owner --no-privileges --exit-on-error -d "<DATABASE_URL from step 3>" mof.dump
psql "<DATABASE_URL from step 3>" -c "select count(*) from pages;"   # same number as on Vercel
```

**Files** — ECS → cluster `mof-cms` → Tasks → **Run new task**: Fargate, task definition `mof-cms-staging` (latest),
private subnets, security group `AppSecurityGroup`, no public IP. Container overrides → `mof-cms` → Command:

1. `npm,run,move-files` → dry run; CloudWatch log group `/ecs/mof-cms-staging` lists what will move.
2. `npm,run,move-files,--,--apply` → copies every file from Vercel Blob to S3 and updates the links. Safe to re-run.

Then ECS → service `mof-cms-staging` → Update → **Desired tasks 2**. Wait until EC2 → Target groups →
`mof-cms-staging` shows 2 healthy targets.

## 6. Switch the address (5 min) — and how to switch back

CloudFront → distribution `d12uioqqxp3bad`:

1. **Origins → Create origin**: domain = Output `LoadBalancerDns`, protocol **HTTPS only**. Keep the old origin.
2. **Behaviors →** edit `Default (*)` (and any other behavior using the old origin):
   origin = new one · Cache policy **CachingDisabled** · Origin request policy **AllViewer** ·
   Allowed methods **GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE** · Redirect HTTP to HTTPS.
3. Optional: behavior `/_next/static/*` → new origin, **CachingOptimized**.
4. Save, wait for **Deployed**, then Invalidations → `/*`.

**Roll back:** point the behaviors back at the old origin and save. Keep the old staging app running for two weeks.

## Checks after the switch

- [ ] `https://cms-admin-staging.medicalofficeforce.com/admin/` opens; the team signs in with their usual logins.
- [ ] Settings → Claude AI shows **Amazon Bedrock** connected; drafting a blog post returns text.
- [ ] Homepage, a blog post and an imported client site match mof-eta.vercel.app, images load.
- [ ] Files & media: a new upload appears and opens.
- [ ] A test demo request reaches monday.com.
- [ ] A small push to `main` is live in ~5 minutes; Actions → Deploy to AWS is green.
- [ ] CloudWatch `/ecs/mof-cms-staging` has no repeated errors.

Problems: Bedrock "refused the request" → model access (step 1) or wrong `BedrockModelId`. Tasks stop at start →
a `REPLACE_ME` left in the secret, or the private subnets have no NAT route. Sign-in loops → behavior missing
**AllViewer**.

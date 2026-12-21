# Running the MOF website platform on AWS (HIPAA)

Staging on AWS: follow [deploy/aws/README.md](../deploy/aws/README.md) (one CloudFormation stack). This page is the production reference: it runs in Medical Office Force's own AWS account, using only
[HIPAA-eligible AWS services](https://aws.amazon.com/compliance/hipaa-eligible-services-reference/), under the AWS
Business Associate Addendum (BAA). The same code runs in both places; environment variables decide which services are used.

> **Before any patient information (PHI) touches AWS:** sign in to the AWS console → **AWS Artifact → Agreements** and
> check that the **AWS Business Associate Addendum** is accepted for the account (or the AWS Organization). If it isn't, accept it there
> first. Without it, AWS is not your business associate, however the services are configured.

## Architecture

```
Visitors ──HTTPS──▶ Application Load Balancer (ACM certificates, one per client site, + AWS WAF)
                      │
                      ▼
               ECS Fargate service: this app (Docker image from ./Dockerfile), 2+ tasks in private subnets
                 │            │                 │                   │
                 ▼            ▼                 ▼                   ▼
          RDS PostgreSQL   S3 (files)     Amazon Bedrock        Secrets Manager
          encrypted,       KMS-encrypted;  (Claude, inside the   (DATABASE_URL,
          Multi-AZ,        public site     AWS account)          SESSION_SECRET …)
          backups          files via
                           CloudFront
```

| Need | AWS service | Notes |
|---|---|---|
| Run the app | **ECS on Fargate** | No servers to patch; scales by task count. |
| HTTPS + many client domains | **Application Load Balancer** + **AWS Certificate Manager** | The dashboard requests and attaches a certificate per site. An ALB holds 25 certificates by default; ask AWS Support to raise the quota (or add a second ALB) before ~25 client sites. |
| Bare domains (example.com) | **Global Accelerator** (optional) | Gives two static IPs for A records. Without it, bare domains forward to www at the registrar. |
| Database | **RDS for PostgreSQL** | Encryption at rest (KMS), Multi-AZ, automated backups 14–35 days, `rds.force_ssl=1`. |
| Files | **S3** + **CloudFront** | Bucket: Block Public Access on, SSE-KMS, versioning; CloudFront with Origin Access Control serves only `public/`. CVs go to `private/` (or a separate bucket) and are opened through 5-minute signed links. |
| AI (Claude) | **Amazon Bedrock** | Enable Claude model access in the Bedrock console; set `AI_PROVIDER=bedrock` and `BEDROCK_MODEL_ID`. |
| Secrets | **Secrets Manager** | Injected into the ECS task as environment variables. |
| Logs & audit | **CloudWatch Logs**, **CloudTrail**, ALB access logs to S3 | The app also keeps its own `audit_log` table (every dashboard change: who, site, what, when). |
| Protection | **AWS WAF** on the ALB | AWS managed rules (Core, Known bad inputs, IP reputation) + rate limit on `/api/contact`, `/api/submit-demo`, `/api/admin/auth/login`. |

## Environment variables (ECS task definition)

| Variable | Value |
|---|---|
| `DATABASE_URL` | `postgres://user:pass@<rds-endpoint>:5432/mof` (from Secrets Manager) |
| `DATABASE_SSL` | `require` (the image includes the RDS certificate bundle in `DATABASE_CA_FILE`) |
| `SESSION_SECRET` | 64 random characters (Secrets Manager) |
| `SESSION_HOURS` | `12` (dashboard sign-in lifetime; default 12) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin login (change the password after the first sign-in) |
| `SITE_URL` | `https://www.medicalofficeforce.com` |
| `SITE_INDEXABLE` | `true` on production only |
| `AWS_REGION` | e.g. `us-east-1` |
| `S3_BUCKET` | Files bucket, e.g. `mof-sites-files` |
| `S3_PRIVATE_BUCKET` | Optional separate bucket for CVs (otherwise `private/` in `S3_BUCKET`) |
| `S3_KMS_KEY_ID` | KMS key ARN for SSE-KMS (otherwise SSE-S3) |
| `FILES_PUBLIC_URL` | CloudFront address for the bucket, e.g. `https://files.medicalofficeforce.com` (serves `public/…`) |
| `AI_PROVIDER` | `bedrock` |
| `BEDROCK_MODEL_ID` | A Claude model ID or inference profile enabled in your Bedrock console |
| `HOSTING_PROVIDER` | `aws` |
| `AWS_ALB_LISTENER_ARN` | The ALB's HTTPS (:443) listener ARN |
| `AWS_APP_HOSTNAME` | The name client domains point to, e.g. `sites.medicalofficeforce.com` (a Route 53 alias to the ALB) |
| `AWS_APEX_IPS` | Optional: the two Global Accelerator IPs, comma separated |
| `MONDAY_API_TOKEN` … | Optional, as on staging |

Not set in production: `BLOB_READ_WRITE_TOKEN`, `VERCEL_API_TOKEN`, `ANTHROPIC_API_KEY`, `LOCAL_FILES_DIR`, `IMPORT_ALLOW_LOCAL`.

## IAM policy for the ECS task role (least privilege)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"], "Resource": ["arn:aws:s3:::mof-sites-files/*"] },
    { "Effect": "Allow", "Action": ["kms:GenerateDataKey", "kms:Decrypt"], "Resource": "<S3 KMS key ARN>" },
    { "Effect": "Allow", "Action": ["bedrock:InvokeModel"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["acm:RequestCertificate", "acm:DescribeCertificate", "acm:DeleteCertificate", "acm:AddTagsToCertificate"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["elasticloadbalancing:AddListenerCertificates", "elasticloadbalancing:RemoveListenerCertificates", "elasticloadbalancing:DescribeListenerCertificates"], "Resource": "*" }
  ]
}
```
(Restrict `bedrock:InvokeModel` to the model/inference-profile ARN and the ELB actions to the listener ARN once known.)

## S3 bucket CORS (dashboard uploads go straight from the browser to S3)

```json
[{ "AllowedOrigins": ["https://www.medicalofficeforce.com"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3000 }]
```

## Steps

1. **BAA**: confirm it in AWS Artifact (see the top of this page).
2. **Network**: VPC with private subnets for ECS and RDS, public subnets for the ALB, NAT gateway (the app calls monday.com, Bedrock and, during imports, the old websites).
3. **RDS PostgreSQL 16**: encrypted, Multi-AZ, parameter `rds.force_ssl = 1`, security group open only to the ECS tasks.
4. **S3 + CloudFront** for files (block public access; CloudFront Origin Access Control on `public/*`; CORS above).
5. **ECR**: `docker build -t mof-sites . && docker push <account>.dkr.ecr.<region>.amazonaws.com/mof-sites:<version>`.
6. **ECS service** (Fargate, 2 tasks, 1 vCPU / 2 GB each) behind the ALB; target group health check `GET /api/health`. On start the container runs the database migrations.
7. **ALB**: HTTP→HTTPS redirect; HTTPS listener with the certificate for `medicalofficeforce.com` + `www`; WAF web ACL attached; access logs to S3.
8. **Bedrock**: request access to the Claude model in the region; set `BEDROCK_MODEL_ID`.
9. **DNS**: point `www.medicalofficeforce.com` and `sites.medicalofficeforce.com` to the ALB (Route 53 alias).
10. **Move the data**: `pg_dump` from the staging database → `pg_restore` into RDS; then `npm run move-files` (dry run) and `npm run move-files -- --apply`: copies every file from Vercel Blob to S3 (CVs to the private area) and switches the links in the database.
11. Sign in, open **Settings → Hosting**: it should show AWS as ready. Connect client domains from **Websites**.

## HIPAA checklist for this platform

Done in the app:
- Every dashboard change is recorded in `audit_log` (user, site, action, time, IP); reads by the dashboard are not.
- Dashboard sign-ins expire after 12 hours; passwords need 10+ characters; every request checks the user's role and site access.
- Client logins see only their own site; code that runs in browsers can only be added by the MOF team; previews run sandboxed.
- Database and file connections are encrypted (TLS to RDS with certificate check; SSE on S3); CVs are private files opened by short signed links.
- Server error logs record where an error happened, not form contents.
- Claude runs through Bedrock inside the AWS account.

Still to decide or do (not code):
- **Multi-factor sign-in for the dashboard.** Recommended before client logins go live (can be added next).
- **monday.com**: leads (name, phone, message) are sent there. monday.com is only a business associate on its Enterprise plan with a signed BAA. Until then, keep the forms' "please don't include medical details" wording, or turn the monday connection off for client sites.
- **Tracking on healthcare websites**: HHS guidance warns that Google Analytics, Meta pixel and similar tools on pages about conditions or appointments can disclose PHI. On client clinic sites, keep tags off appointment and contact pages, or use a server-side, BAA-covered analytics tool.
- **Daisy / Vapi voice widget, JotForm, CookieYes**: use only with a BAA (Vapi and JotForm offer HIPAA plans) if visitors may say or type health information.
- **Staging on Vercel** is not covered by a BAA: use test data only there.
- Policies: risk assessment, workforce training, incident response, access reviews, backup restore tests (quarterly).

import dns from "node:dns/promises";
import { HttpError } from "./auth";

/**
 * Client domains on AWS (production): HOSTING_PROVIDER=aws.
 * Connecting a domain requests a free HTTPS certificate from AWS Certificate Manager for the domain and its www/bare
 * partner, shows the DNS records that prove ownership and point the domain here, and attaches the certificate to the
 * load balancer's HTTPS listener once AWS has issued it. Uses the server's AWS role; no keys are stored.
 *
 * Environment: AWS_REGION, AWS_ALB_LISTENER_ARN (HTTPS :443 listener), AWS_APP_HOSTNAME (the address client domains point to,
 * e.g. sites.medicalofficeforce.com → the load balancer), optional AWS_APEX_IPS (static IPs, e.g. from Global Accelerator).
 */
export const awsHosting = () => process.env.HOSTING_PROVIDER === "aws";

export function awsConfig() {
  return {
    region: process.env.AWS_REGION || "",
    listenerArn: process.env.AWS_ALB_LISTENER_ARN || "",
    appHost: (process.env.AWS_APP_HOSTNAME || "").toLowerCase().replace(/\.$/, ""),
    apexIps: String(process.env.AWS_APEX_IPS || "").split(/[\s,]+/).filter(Boolean),
    connected: !!(process.env.AWS_REGION && process.env.AWS_ALB_LISTENER_ARN && process.env.AWS_APP_HOSTNAME),
  };
}

let acm, elb;
async function clients(cfg) {
  if (!acm) {
    const [{ ACMClient }, { ElasticLoadBalancingV2Client }] = await Promise.all([import("@aws-sdk/client-acm"), import("@aws-sdk/client-elastic-load-balancing-v2")]);
    acm = new ACMClient({ region: cfg.region });
    elb = new ElasticLoadBalancingV2Client({ region: cfg.region });
  }
  return { acm, elb };
}

const isApex = (d) => d.split(".").length === 2;

/** Requests one certificate covering all the site's domains. Returns the certificate ARN. */
export async function requestCertificate(cfg, names, siteSlug) {
  const { acm } = await clients(cfg);
  const { RequestCertificateCommand } = await import("@aws-sdk/client-acm");
  const [primary, ...rest] = names;
  try {
    const r = await acm.send(new RequestCertificateCommand({
      DomainName: primary,
      SubjectAlternativeNames: rest.length ? [primary, ...rest] : undefined,
      ValidationMethod: "DNS",
      IdempotencyToken: (siteSlug + names.join("")).replace(/[^A-Za-z0-9]/g, "").slice(0, 32) || undefined,
      Tags: [{ Key: "mof-site", Value: siteSlug.slice(0, 128) }],
    }));
    return r.CertificateArn;
  } catch (e) {
    throw new HttpError(502, `AWS Certificate Manager: ${e?.message || e}`);
  }
}

async function describe(cfg, arn) {
  const { acm } = await clients(cfg);
  const { DescribeCertificateCommand } = await import("@aws-sdk/client-acm");
  // ACM fills in the validation records a few seconds after the request.
  for (let i = 0; i < 4; i++) {
    const r = await acm.send(new DescribeCertificateCommand({ CertificateArn: arn }));
    const c = r.Certificate;
    if (c.Status !== "PENDING_VALIDATION" || (c.DomainValidationOptions || []).every((o) => o.ResourceRecord)) return c;
    await new Promise((res) => setTimeout(res, 1500));
  }
  return (await acm.send(new DescribeCertificateCommand({ CertificateArn: arn }))).Certificate;
}

async function attached(cfg, arn) {
  const { elb } = await clients(cfg);
  const { DescribeListenerCertificatesCommand } = await import("@aws-sdk/client-elastic-load-balancing-v2");
  let marker;
  do {
    const r = await elb.send(new DescribeListenerCertificatesCommand({ ListenerArn: cfg.listenerArn, Marker: marker }));
    if ((r.Certificates || []).some((c) => c.CertificateArn === arn)) return true;
    marker = r.NextMarker;
  } while (marker);
  return false;
}

async function attach(cfg, arn) {
  const { elb } = await clients(cfg);
  const { AddListenerCertificatesCommand } = await import("@aws-sdk/client-elastic-load-balancing-v2");
  await elb.send(new AddListenerCertificatesCommand({ ListenerArn: cfg.listenerArn, Certificates: [{ CertificateArn: arn }] }));
}

/** Detaches and deletes a site's certificate (when its domains change or are removed). */
export async function releaseCertificate(cfg, arn) {
  if (!arn) return;
  const { elb, acm } = await clients(cfg);
  const { RemoveListenerCertificatesCommand } = await import("@aws-sdk/client-elastic-load-balancing-v2");
  const { DeleteCertificateCommand } = await import("@aws-sdk/client-acm");
  await elb.send(new RemoveListenerCertificatesCommand({ ListenerArn: cfg.listenerArn, Certificates: [{ CertificateArn: arn }] })).catch(() => {});
  await acm.send(new DeleteCertificateCommand({ CertificateArn: arn })).catch(() => {});
}

async function ips(name) {
  try { return await dns.resolve4(name); } catch { return []; }
}

/** Does the domain already point here? */
async function pointsHere(cfg, name) {
  if (!isApex(name)) {
    try {
      const c = await dns.resolveCname(name);
      if (c.some((x) => x.toLowerCase().replace(/\.$/, "") === cfg.appHost)) return true;
    } catch {}
  }
  const [mine, theirs] = await Promise.all([cfg.apexIps.length ? cfg.apexIps : ips(cfg.appHost), ips(name)]);
  return theirs.length > 0 && theirs.some((ip) => mine.includes(ip));
}

/**
 * Status of every domain of a site, plus the DNS records to set: the certificate's ownership records (CNAME) and the
 * records that send visitors here (www: CNAME to the app address; bare domain: static IPs, or forwarding to www).
 */
export async function awsDomainStatus(cfg, site) {
  const names = site.domains || [];
  const arn = site.theme?.aws?.certArn;
  let cert = null;
  if (arn) cert = await describe(cfg, arn).catch(() => null);
  const issued = cert?.Status === "ISSUED";
  if (issued && !(await attached(cfg, arn).catch(() => false))) await attach(cfg, arn).catch(() => {});
  const records = [];
  for (const o of cert?.DomainValidationOptions || []) {
    if (o.ResourceRecord && o.ValidationStatus !== "SUCCESS") records.push({ type: "CNAME", name: o.ResourceRecord.Name.replace(/\.$/, ""), value: o.ResourceRecord.Value.replace(/\.$/, ""), note: "proves you own the domain (HTTPS certificate)" });
  }
  const list = [];
  for (const name of names) {
    const ok = await pointsHere(cfg, name);
    if (!ok) {
      if (isApex(name)) {
        if (cfg.apexIps.length) for (const ip of cfg.apexIps) records.push({ type: "A", name: "@", value: ip });
        else records.push({ type: "ALIAS / ANAME", name: "@", value: cfg.appHost, note: "if the registrar has no ALIAS record, use its domain forwarding to https://" + (names.find((n) => !isApex(n)) || "www." + name) });
      } else {
        records.push({ type: "CNAME", name: name.split(".").slice(0, -2).join(".") || "www", value: cfg.appHost });
      }
    }
    const validated = (cert?.DomainValidationOptions || []).find((o) => o.DomainName === name)?.ValidationStatus === "SUCCESS";
    list.push({ name, added: !!cert, verified: issued || validated, dnsOk: ok, ready: issued && ok, records: [] });
  }
  return { domains: list, records, ready: list.length > 0 && list.every((d) => d.ready), certificate: cert?.Status || "NONE" };
}

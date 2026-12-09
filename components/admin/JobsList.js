"use client";
import { viewUrl } from "./siteLink";
import { useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Badge, Msg, useMsg } from "./ui";

export default function JobsList() {
  const [jobs, setJobs] = useState(null);
  const [msg, say] = useMsg();
  useEffect(() => { api("jobs").then((d) => setJobs(d.jobs)).catch((e) => say("err", e.message)); }, []);
  async function create() {
    const title = prompt("Job title");
    if (!title) return;
    try { const { id } = await api("jobs", { method: "POST", data: { title } }); location.href = `/admin/jobs/${id}`; } catch (e) { say("err", e.message); }
  }
  return (
    <>
      <div className="a-head"><div><h1>Job postings</h1><p>Open roles show on <a href={viewUrl("/careers/")} target="_blank" rel="noopener">/careers/</a>. Drafts and closed roles stay hidden.</p></div><button className="a-btn primary" onClick={create}>New job</button></div>
      <Msg msg={msg} />
      {!jobs ? <p>Loading…</p> : !jobs.length ? <div className="a-card"><p>No jobs yet. <a href="/admin/import">Import your WordPress job openings</a> or create one.</p></div> : (
        <table className="a-table"><thead><tr><th>Role</th><th>Department</th><th>Location</th><th>Type</th><th>Status</th><th>Applications</th><th>Updated</th></tr></thead><tbody>
          {jobs.map((j) => (
            <tr key={j.id}><td><a href={`/admin/jobs/${j.id}`}><b>{j.title}</b></a></td><td>{j.department}</td><td>{j.location_type}</td><td>{j.employment_type}</td><td><Badge v={j.status} /></td><td>{j.applications}</td><td className="a-muted">{fmtDate(j.updated_at)}</td></tr>
          ))}
        </tbody></table>
      )}
    </>
  );
}

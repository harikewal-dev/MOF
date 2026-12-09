"use client";
import { useState } from "react";

export default function ApplyForm({ slug, company = "Medical Office Force" }) {
  const [state, setState] = useState({ status: "idle", message: "" });
  async function submit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState({ status: "sending", message: "" });
    try {
      const res = await fetch(`/api/jobs/${slug}/apply`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Your application could not be sent. Please try again.");
      setState({ status: "done", message: "Thank you. Your application has been received and our team will be in touch." });
      e.target.reset();
    } catch (err) {
      setState({ status: "error", message: err.message });
    }
  }
  if (state.status === "done") return <p className="notice" role="status">{state.message}</p>;
  return (
    <form className="apply-form" onSubmit={submit}>
      <div className="field"><label htmlFor="ap-name">Full name</label><input id="ap-name" name="name" required autoComplete="name" /></div>
      <div className="field"><label htmlFor="ap-email">Email</label><input id="ap-email" name="email" type="email" required autoComplete="email" /></div>
      <div className="field"><label htmlFor="ap-phone">Phone</label><input id="ap-phone" name="phone" type="tel" autoComplete="tel" /></div>
      <div className="field"><label htmlFor="ap-li">LinkedIn profile (optional)</label><input id="ap-li" name="linkedin" type="url" placeholder="https://" /></div>
      <div className="field"><label htmlFor="ap-cv">CV / resume (PDF or Word, up to 5 MB)</label><input id="ap-cv" name="resume" type="file" accept=".pdf,.doc,.docx" /></div>
      <div className="field"><label htmlFor="ap-cl">Why this role? (optional)</label><textarea id="ap-cl" name="cover_letter" rows={4} maxLength={3000} /></div>
      <div className="hp" aria-hidden="true"><label htmlFor="ap-web">Website</label><input id="ap-web" name="website" tabIndex={-1} autoComplete="off" /></div>
      <label className="consent"><input type="checkbox" name="consent" required /> <span>I agree that {company} may store my application and contact me about this and future roles.</span></label>
      {state.status === "error" ? <p className="err-msg" role="alert" style={{ display: "block" }}>{state.message}</p> : null}
      <button className="btn btn-primary btn-block" type="submit" disabled={state.status === "sending"}>{state.status === "sending" ? "Sending…" : "Submit application"}</button>
    </form>
  );
}

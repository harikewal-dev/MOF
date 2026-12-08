"use client";
import { useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg } from "./ui";

export default function NewPost() {
  const [f, setF] = useState({ topic: "", keywords: "", outline: "", audience: "", words: 1400, author_name: "" });
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function generate(e) {
    e.preventDefault();
    setBusy(true); say("info", "Claude is writing the draft. This usually takes 30–90 seconds…");
    try {
      const { id } = await api("ai/blog", { method: "POST", data: f });
      window.location.href = `/admin/posts/${id}?generated=1`;
    } catch (x) { say("err", x.message); setBusy(false); }
  }
  async function manual() {
    const title = prompt("Post title");
    if (!title) return;
    try { const { id } = await api("posts", { method: "POST", data: { title } }); window.location.href = `/admin/posts/${id}`; } catch (x) { say("err", x.message); }
  }
  return (
    <>
      <div className="a-head"><div><a href="/admin/posts">← Blog posts</a><h1>New blog post</h1><p>Let Claude write a first draft, or start from a blank page.</p></div></div>
      <Msg msg={msg} />
      <div className="a-grid a-g2">
        <form className="a-card a-ai" onSubmit={generate}>
          <h2>✦ Generate a draft with Claude</h2>
          <Field label="Topic" hint="(required)"><textarea rows={2} required value={f.topic} onChange={set("topic")} placeholder="e.g. What the 2027 RPM billing changes mean for primary care practices" /></Field>
          <Field label="Target keywords" hint="(comma separated)"><input value={f.keywords} onChange={set("keywords")} placeholder="remote patient monitoring billing 2027, CPT 99454" /></Field>
          <Field label="Outline or notes" hint="(optional)"><textarea rows={5} value={f.outline} onChange={set("outline")} placeholder={"Points to cover, facts to include, sources to cite…"} /></Field>
          <div className="a-grid a-g2">
            <Field label="Audience"><input value={f.audience} onChange={set("audience")} placeholder="Practice owners and managers" /></Field>
            <Field label="Length (words)"><input type="number" min={500} max={3000} step={100} value={f.words} onChange={set("words")} /></Field>
          </div>
          <Field label="Author name"><input value={f.author_name} onChange={set("author_name")} placeholder="Shown on the article" /></Field>
          <button className="a-btn ai" style={{ width: "100%" }} disabled={busy}>{busy ? "Writing…" : "Generate draft"}</button>
          <p className="a-muted" style={{ fontSize: ".82rem", marginBottom: 0 }}>The draft opens in the editor as a Draft. It is not published until someone with publisher rights approves it.</p>
        </form>
        <div className="a-card">
          <h2>Write it yourself</h2>
          <p className="a-muted">Open a blank post in the Markdown editor. You can still ask Claude to improve sections later.</p>
          <button className="a-btn primary" onClick={manual}>Start a blank post</button>
        </div>
      </div>
    </>
  );
}

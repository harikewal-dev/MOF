"use client";
import { useEffect } from "react";

/** Inserts admin-supplied HTML (for example a vendor tag) once, running any scripts it contains. */
export default function RawHtml({ html, target = "body" }) {
  useEffect(() => {
    if (!html) return;
    const key = "raw-" + target + "-" + html.length;
    if (document.querySelector(`[data-raw-html="${key}"]`)) return;
    const holder = document.createElement("div");
    holder.innerHTML = html;
    const parent = target === "head" ? document.head : document.body;
    Array.from(holder.childNodes).forEach((node) => {
      let el = node;
      if (node.nodeName === "SCRIPT") {
        el = document.createElement("script");
        Array.from(node.attributes).forEach((a) => el.setAttribute(a.name, a.value));
        el.text = node.textContent;
      }
      if (el.nodeType === 1) el.setAttribute("data-raw-html", key);
      parent.appendChild(el);
    });
  }, [html, target]);
  return null;
}

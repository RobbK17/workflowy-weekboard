/* Outliner add-on: shared drawing helpers for every view.
     wbOutline.render.name(html)   -> DocumentFragment of a node's name with its inline styles (bold, italic, strike, code, links)
                                      and nothing else: unknown tags keep only their text, links only http(s)/mailto, and
                                      encrypted text (wbenc1.…) shows as 🔒 through the board's maskTokens().
     wbOutline.render.plain(html)  -> the name as plain text (for titles, type-ahead and breadcrumbs), 🔒 masked
     wbOutline.render.glyph(node)  -> the marker for a line: • bullet, ☐/☑ todo, H1–H3, ❝ quote, { } code, ▦ table
     wbOutline.render.link(id)     -> the node's WorkFlowy address */
(function () {
  "use strict";
  const mask = (s) => (typeof maskTokens === "function" ? maskTokens(s) : String(s == null ? "" : s));
  const KEEP = { B: "b", STRONG: "b", I: "i", EM: "i", S: "s", STRIKE: "s", DEL: "s", U: "u", CODE: "code" };
  const SAFE_HREF = /^(https?:|mailto:)/i;
  // A <template>'s content is inert: nothing in it loads or runs. Event-handler attributes are renamed first only so the
  // browser doesn't log a (harmless, already blocked) CSP report for them; copy() below drops every attribute anyway.
  function parse(s) {
    const t = document.createElement("template");
    t.innerHTML = s.replace(/<[^>]*>/g, (tag) => tag.replace(/(\s)on[a-z]+\s*=/gi, "$1data-off="));
    return t.content;
  }

  function copy(src, out) {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) { out.append(mask(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (tag === "SCRIPT" || tag === "STYLE") continue;
      if (tag === "BR") { out.append(" "); continue; }
      let el = null;
      if (KEEP[tag]) el = document.createElement(KEEP[tag]);
      else if (tag === "A") {
        const href = (n.getAttribute("href") || "").trim();
        if (SAFE_HREF.test(href)) { el = document.createElement("a"); el.href = href; el.target = "_blank"; el.rel = "noopener noreferrer"; }
      } else if (tag === "TIME") { el = document.createElement("span"); el.className = "oldate"; }
      if (el) { copy(n, el); out.append(el); } else copy(n, out);
    }
    return out;
  }

  const render = {
    name(html) {
      const s = String(html || "");
      const frag = document.createDocumentFragment();
      if (!s.trim()) { const e = document.createElement("span"); e.className = "olempty"; e.textContent = "(empty)"; frag.append(e); return frag; }
      if (!/[<&]/.test(s)) { frag.append(mask(s)); return frag; }
      return copy(parse(s), frag);
    },
    plain(html) {
      const s = String(html || "");
      if (!/[<&]/.test(s)) return mask(s);
      return mask(parse(s).textContent || "");
    },
    glyph(n) {
      switch (n && n.layoutMode) {
        case "todo": return n.completedAt ? "☑" : "☐";
        case "h1": return "H1";
        case "h2": return "H2";
        case "h3": return "H3";
        case "quote-block": return "❝";
        case "code-block": return "{ }";
        case "table": return "▦";
        default: return "•";
      }
    },
    link(id) { return id && id !== "None" ? "https://workflowy.com/#/" + String(id).replace(/-/g, "").slice(-12) : "https://workflowy.com/"; },
  };
  window.wbOutline = window.wbOutline || {};
  window.wbOutline.render = render;
})();

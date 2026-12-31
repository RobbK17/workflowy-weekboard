/* Outliner add-on: shared drawing helpers for every view.
     wbOutline.render.name(html)   -> DocumentFragment of a node's name with its inline styles (bold, italic, strike, code, links,
                                      and WorkFlowy's text colors and highlights: <span class="colored c-pink"> / bc-yellow)
                                      and nothing else: unknown tags keep only their text, links only http(s)/mailto, and
                                      encrypted text (wbenc1.…) shows as 🔒 through the board's maskTokens().
     wbOutline.render.plain(html)  -> the name as plain text (for titles, type-ahead and breadcrumbs), 🔒 masked
     wbOutline.render.glyph(node)  -> the marker for a line: • bullet, ◆ mirrored, ☐/☑ todo, H1–H3, ❝ quote, { } code, ▦ table
     wbOutline.render.link(id)     -> the node's WorkFlowy address
     wbOutline.render.name(html, { links: true })  -> the same, with bare web addresses made into links (for notes)
     wbOutline.render.noteMd(md, box)  -> draws a note given as Markdown (namemd.toMd(note, { note: true })) into box with the
                                      Markdown add-on's renderer, keeping WorkFlowy's colors and underline; without the add-on,
                                      WorkFlowy's own formatting only */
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

  const URL_RE = /(https?:\/\/[^\s<>"')\]]+)/g;
  function linkify(text, out) {
    for (const part of text.split(URL_RE)) {
      if (/^https?:\/\//.test(part)) { const a = document.createElement("a"); a.href = part; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = part; out.append(a); }
      else if (part) out.append(part);
    }
  }
  function copy(src, out, links) {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) { if (links && out.nodeName !== "A") linkify(mask(n.nodeValue), out); else out.append(mask(n.nodeValue)); continue; }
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
      else if (tag === "SPAN") {
        // WorkFlowy's colors: "colored c-<color>" (text) and "colored bc-<color>" (highlight). Only those names are kept,
        // as our own classes (olclr-c-pink …), so no other class or style from the name reaches the page.
        const cls = (n.getAttribute("class") || "").trim().split(/\s+/);
        if (cls[0] === "colored") {
          const keep = cls.slice(1).filter((c) => /^(?:c|bc)-[a-z]{2,12}$/.test(c));
          if (keep.length) { el = document.createElement("span"); el.className = "olclr " + keep.map((c) => "olclr-" + c).join(" "); }
        }
      }
      if (el) { copy(n, el, links); out.append(el); } else copy(n, out, links);
    }
    return out;
  }

  const FILE_LINE = /^[^\\/:*?"<>|\r\n]{1,200}\.(?:pdf|docx?|dotx?|xlsx?|xlsm|xltx|csv|tsv|pptx?|potx|odt|ods|odp|rtf|txt|md|pages|numbers|key|png|jpe?g|gif|webp|bmp|tiff?|heic|svg|ico|psd|ai|mp3|m4a|wav|flac|ogg|mp4|m4v|mov|avi|mkv|webm|zip|7z|rar|gz|tar|json|xml|html?|eml|msg|ics|vsdx?|one|epub|dwg)$/i;
  /* The board's new look (?look=new): a task's priority, time and estimate (!p1 @4pm ~1h) are shown as badges, as on
     the board's cards. The codes themselves stay in the line and come back while it is edited. The usual look shows the codes. */
  const badges = () => typeof newLook !== "undefined" && newLook && typeof EST_RE !== "undefined" && typeof parsePrio === "function";
  const isTask = (n) => !!n && n.layoutMode === "todo";
  const KINDS = () => [["p", PRIO_RE, (m) => "P" + m[2]],
    ["t", TIME_RE, (m) => { const h = Number(m[2] || m[6]), ap = (m[4] || "").toLowerCase(); return (typeof fmtTimeBlock === "function" ? fmtTimeBlock : fmtTime)(ap ? (h % 12) + (ap === "p" ? 12 : 0) : h, Number(m[3] || m[7] || 0)); }],
    ["e", EST_RE, (m) => fmtMins(parseEst(m[0]))]];
  // Puts each code in box in a <span class="olcode" data-k data-b> (its kind and what its badge says) and returns those spans. The text doesn't change.
  function codes(box) {
    const out = [];
    for (const [k, re, say] of KINDS()) {
      if (!re.test(box.textContent)) continue;
      const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let t, m = null;
      while ((t = w.nextNode())) if (!(t.parentElement && t.parentElement.closest("a, code, .olcode")) && (m = re.exec(t.data))) break;
      if (!t || !m) continue;
      let to = m.index + m[0].length; if (m.index === 0 && !/^\s/.test(m[0]) && t.data[to] === " ") to++;        // at the start, the space after it goes along
      t.splitText(to); const mid = t.splitText(m.index), s = document.createElement("span");
      s.className = "olcode"; s.dataset.k = k; s.dataset.b = say(m); mid.replaceWith(s); s.append(mid); out.push(s);
    }
    return out;
  }

  const render = {
    // a line's name for reading: a task's codes as badges after its text
    line(n) {
      if (!badges() || !isTask(n)) return render.name(n && n.name);
      const box = document.createElement("div"); box.append(render.name(n.name));
      const all = codes(box); if (!all.length) return render.name(n.name);
      for (const s of all) s.remove();
      if (!box.textContent.trim()) return render.name(n.name);          // nothing but codes: show them
      for (const s of all) {
        const k = s.dataset.k; if (k === "e" && (n.completedAt || (typeof prefs !== "undefined" && prefs.hideEst) || (typeof hideEst !== "undefined" && hideEst))) continue;
        const b = document.createElement("span"); b.className = k === "p" ? "pbadge p" + s.dataset.b[1] : k === "t" ? "bellb" : "ebadge";
        const say = (k === "t" ? "🔔 " : k === "e" ? "⏱ " : "") + s.dataset.b; if (typeof icoText === "function") icoText(b, say); else b.textContent = say;
        b.title = k === "p" ? "Priority" : k === "t" ? "Time" : "Time estimate"; box.append(b);
      }
      const f = document.createDocumentFragment(); f.append(...box.childNodes); return f;
    },
    // for a box you type in (Writer): the codes stay in its text; page.html draws them as badges until you click in
    mark(box, n) { if (badges() && isTask(n)) codes(box); },
    // plain text of a name without a task's codes, for the path and lists
    short(text, n) {
      if (!badges() || !isTask(n)) return text;
      const box = document.createElement("div"); box.textContent = text; for (const s of codes(box)) s.remove();
      return box.textContent.trim() || text;
    },
    prio(n) { const p = badges() && isTask(n) ? parsePrio(render.plain(n.name)) : 0; return p ? " olp" + p : ""; },
    name(html, opts = {}) {
      const s = String(html || "");
      const frag = document.createDocumentFragment();
      if (!s.trim()) { const e = document.createElement("span"); e.className = "olempty"; e.textContent = "(empty)"; frag.append(e); return frag; }
      if (!/[<&]/.test(s)) { if (opts.links) linkify(mask(s), frag); else frag.append(mask(s)); return frag; }
      return copy(parse(s), frag, !!opts.links);
    },
    noteMd(md, box) {
      const text = mask(String(md || ""));
      const md2 = window.wbMd && typeof window.wbMd.render === "function";
      if (!md2) {                                                    // no Markdown add-on: WorkFlowy's own formatting
        const nm = window.wbOutline.namemd;
        box.append(render.name(nm ? nm.fromMd(text, { note: true }) : text, { links: true }));
        return;
      }
      // Colors and underline go through the Markdown renderer as private marks, then become spans again.
      const cls = [];
      const marked = text.replace(/<span class="colored((?: (?:c|bc)-[a-z]{2,12})+)">|<\/span>|<u>|<\/u>|<time\b[^>]*>|<\/time>/gi, (m, c) => {
        if (c) { cls.push(c.trim()); return "\uE010" + (cls.length - 1) + "\uE011"; }
        if (m === "</span>") return "\uE012";
        if (m.toLowerCase() === "<u>") return "\uE013";
        if (m.toLowerCase() === "</u>") return "\uE014";
        return "";                                                  // a date keeps its words
      });
      box.classList.add("nt-view");
      window.wbMd.render(marked, box);
      if (!/[\uE010-\uE014]/.test(box.textContent)) return;
      // each mark into its own text node, then wrap what lies between each pair
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), texts = [];
      while (walker.nextNode()) if (/[\uE010-\uE014]/.test(walker.currentNode.nodeValue)) texts.push(walker.currentNode);
      const marks = [];
      for (const t of texts) {
        const parts = t.nodeValue.split(/(\uE010\d+\uE011|[\uE012-\uE014])/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          const node = document.createTextNode(part);
          if (/^(\uE010\d+\uE011|[\uE012-\uE014])$/.test(part)) marks.push(node);
          frag.append(node);
        }
        t.replaceWith(frag);
      }
      const wrap = (open, close, el) => {
        const r = document.createRange(); r.setStartAfter(open); r.setEndBefore(close);
        el.append(r.extractContents()); r.insertNode(el);
      };
      const stack = [];
      for (const m of marks) {
        const v = m.nodeValue;
        if (v[0] === "\uE010") stack.push({ m, kind: "c", c: cls[+v.slice(1, -1)] });
        else if (v === "\uE013") stack.push({ m, kind: "u" });
        else {
          const want = v === "\uE012" ? "c" : "u";
          for (let i = stack.length - 1; i >= 0; i--) {
            if (stack[i].kind !== want) continue;
            const o = stack.splice(i, 1)[0];
            const el = document.createElement(want === "u" ? "u" : "span");
            if (want === "c") el.className = "olclr " + o.c.split(/\s+/).map((k) => "olclr-" + k).join(" ");
            try { wrap(o.m, m, el); } catch (e) { /* marks in different blocks: leave the words plain */ }
            break;
          }
        }
      }
      for (const m of marks) m.remove();
    },
    plain(html) {
      const s = String(html || "");
      if (!/[<&]/.test(s)) return mask(s);
      return mask(parse(s).textContent || "");
    },
    glyph(n) {
      switch (n && n.layoutMode) {
        case "todo": return n.completedAt ? "☑" : "☐";
        case "numbered": return window.wbOutline.store.numberOf(n.id) + ".";
        case "h1": return "H1";
        case "h2": return "H2";
        case "h3": return "H3";
        case "quote-block": return "❝";
        case "code-block": return "{ }";
        case "table": return "▦";
        default: return n && (n.mirrorOf || n.mirrors) ? "◆" : "•";     // WorkFlowy draws a mirrored line with a diamond
      }
    },
    // "Mirror of a line elsewhere" / "Mirrored in 2 other places", or "" for an ordinary line
    mirrorText(n) {
      if (n && n.mirrorOf) return "Mirror of a line elsewhere";
      const k = n && n.mirrors;
      return k ? `Mirrored in ${k} other place${k === 1 ? "" : "s"}` : "";
    },
    /* A line whose whole text is a file name ("Budget.xlsx"). WorkFlowy's API doesn't say which lines hold a file, so the
       name is all there is. Never in the standalone app, which keeps files itself (window.wbFiles, its add-on). */
    isFile(n) { return document.documentElement.dataset.storage !== "local" && !!n && FILE_LINE.test(render.plain(n.name).replace(/(?:^|\s)[#@!][^\s.]+(?=\s|$)/g, " ").trim()); },
    // what goes in front of a line's name: a 📎 that opens a file's line in WorkFlowy; nothing for other lines
    clip(n) {
      if (!render.isFile(n) || String(n.id).startsWith("tmp-")) return "";
      const a = document.createElement("a");
      a.className = "olclip"; a.href = render.link(n.id); a.target = "_blank"; a.rel = "noopener"; a.tabIndex = -1; a.draggable = false;
      a.textContent = "📎"; a.title = "This looks like a file: open the line in WorkFlowy"; a.setAttribute("aria-label", "Open this file's line in WorkFlowy");
      for (const ev of ["click", "mousedown", "dblclick"]) a.addEventListener(ev, (e) => e.stopPropagation());
      return a;
    },
    // the standalone app's files on a line, or nothing
    files(n) { return (window.wbFiles && n && window.wbFiles.row(n)) || ""; },
    link(id) { return id && id !== "None" ? "https://workflowy.com/#/" + String(id).replace(/-/g, "").slice(-12) : "https://workflowy.com/"; },
  };
  window.wbOutline = window.wbOutline || {};
  window.wbOutline.render = render;
})();

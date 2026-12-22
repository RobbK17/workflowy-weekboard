/* Outliner add-on: a WorkFlowy name as Markdown, and back (the editor popup's Name mode).
     wbOutline.namemd.toMd(raw)   -> Markdown for a stored name:
                                     <b> **bold**, <i> *italics*, <s> ~~struck~~, <code> `code`, <a href> [text](href).
                                     Underline, colors / highlights and dates have no Markdown, so they stay as their
                                     WorkFlowy tags: <u>…</u>, <span class="colored c-pink">…</span>, <time …>…</time>.
                                     Characters that Markdown would read as formatting are escaped with \.
     wbOutline.namemd.fromMd(md)  -> the stored name for that Markdown (WorkFlowy's tags; text escaped as HTML).
   Only these tags come back from Markdown; any other < is plain text. A date (<time>) is kept exactly as WorkFlowy wrote
   it. A name you don't change is never saved again, so nothing is rewritten just by opening it. */
(function () {
  "use strict";
  const COLOR = /^(?:c|bc)-[a-z]{2,12}$/;
  // a link's address: web, mail, WorkFlowy (/#/…) or a relative one (a file name); never a script (javascript:, data:)
  const SAFE_HREF = { test: (h) => !/^[a-z][a-z0-9+.-]*:/i.test(h) || /^(?:https?|mailto):/i.test(h) };
  const TIME = /<time\b[^>]*>[\s\S]*?<\/time>/gi;
  const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const escMd = (s) => String(s).replace(/([\\`*\[\]<])/g, "\\$1").replace(/~~/g, "\\~\\~");
  const colorClasses = (cls) => {
    const list = String(cls || "").trim().split(/\s+/);
    if (list[0] !== "colored") return null;
    const rest = list.slice(1).filter((c) => COLOR.test(c));
    return rest.length ? "colored " + rest.join(" ") : null;
  };
  // **x ** reads badly as Markdown: the spaces go outside the marks
  const wrap = (mark, inner) => {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
    return m[2] ? m[1] + mark + m[2] + mark + m[3] : inner;
  };

  // opts.note: a note. Its text is left as typed (it may already hold Markdown, which then becomes WorkFlowy's
  // formatting when saved); only WorkFlowy's tags are turned into marks.
  function toMd(raw, opts = {}) {
    const s = String(raw || "");
    const esc = opts.note ? (t) => t : escMd;
    if (!/[<&]/.test(s)) return esc(s);
    const times = [];
    const held = s.replace(TIME, (t) => { times.push(t); return "\uE000" + (times.length - 1) + "\uE000"; });
    const tpl = document.createElement("template");
    tpl.innerHTML = held.replace(/<[^>]*>/g, (tag) => tag.replace(/(\s)on[a-z]+\s*=/gi, "$1data-off="));
    const walk = (node) => {
      let out = "";
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { out += n.nodeValue.split(/\uE000(\d+)\uE000/).map((part, i) => (i % 2 ? times[+part] : esc(part))).join(""); continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName, inner = () => walk(n);
        if (tag === "B" || tag === "STRONG") out += wrap("**", inner());
        else if (tag === "I" || tag === "EM") out += wrap("*", inner());
        else if (tag === "S" || tag === "STRIKE" || tag === "DEL") out += wrap("~~", inner());
        else if (tag === "CODE") { const t = n.textContent, tick = t.includes("`") ? "``" : "`"; out += tick + (tick === "``" ? " " + t + " " : t) + tick; }
        else if (tag === "U") out += "<u>" + inner() + "</u>";
        else if (tag === "A") {
          const href = (n.getAttribute("href") || "").trim();
          out += href ? "[" + inner() + "](" + href.replace(/ /g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29") + ")" : inner();
        } else if (tag === "SPAN") { const c = colorClasses(n.getAttribute("class")); out += c ? '<span class="' + c + '">' + inner() + "</span>" : inner(); }
        else if (tag === "BR") out += " ";
        else if (tag === "SCRIPT" || tag === "STYLE") continue;
        else out += inner();
      }
      return out;
    };
    return walk(tpl.content);
  }

  // Markdown back to WorkFlowy's tags: a small parser for the marks toMd writes (and the same ones typed by hand).
  // Marks only count when they hug words (**bold**, not "a * b") and stay on one line; in a note, ``` fences and code
  // that runs over lines stay as typed, for the Markdown add-on.
  function fromMd(md, opts = {}) {
    const s = String(md || "");
    const note = !!opts.note;
    const RAW = /^(?:<u>|<\/u>|<span class="colored(?: (?:c|bc)-[a-z]{2,12})+">|<\/span>|<time\b[^>]*>[\s\S]*?<\/time>)/i;
    // the index of the closing mark before `end`, skipping escapes, code and raw tags; -1 if there is none.
    // For * and **, `inner` holds the marks opened on the way (1 or 2 stars), so "***" closes the inner one first.
    function close(i, mark, end) {
      const stars = mark[0] === "*" ? mark.length : 0, inner = [];
      for (let j = i; j < end; j++) {
        const ch = s[j];
        if (ch === "\\" && /[!-\/:-@\[-`{-~]/.test(s[j + 1] || "")) { j++; continue; }
        if (ch === "`") { const run = /^`+/.exec(s.slice(j))[0], end = s.indexOf(run, j + run.length); if (end > 0) { j = end + run.length - 1; continue; } }
        if (ch === "<") { const r = RAW.exec(s.slice(j)); if (r) { j += r[0].length - 1; continue; } }
        if (ch === "\n") return -1;                                    // marks never run over lines
        if (stars && ch === "*") {
          const run = /^\*+/.exec(s.slice(j, end))[0].length;
          const closes = j > i && !/\s/.test(s[j - 1]), opens = j + run < end && !/\s/.test(s[j + run]);
          let left = run;
          if (closes && run <= 2) {
            const k = inner.lastIndexOf(run);
            if (k >= 0) { inner.length = k; left = 0; } else if (run === stars) return j;
          } else if (closes) {
            while (inner.length && left >= inner[inner.length - 1]) left -= inner.pop();
            if (!inner.length && left >= stars) return j + run - left;
          }
          if (left && opens) { if (left >= 2) inner.push(2); if (left !== 2) inner.push(1); }
          j += run - 1; continue;
        }
        if (!stars && s.startsWith(mark, j) && j > i && !/\s/.test(s[j - 1])) return j;
      }
      return -1;
    }
    function parse(i, end) {
      let out = "";
      while (i < end) {
        const ch = s[i], rest = s.slice(i, end);
        if (ch === "\\" && i + 1 < end && /[!-\/:-@\[-`{-~]/.test(s[i + 1])) { out += escHtml(s[i + 1]); i += 2; continue; }   // only punctuation is escaped (C:\Users stays)
        if (ch === "`") {
          const run = /^`+/.exec(rest)[0], stop = s.indexOf(run, i + run.length);
          const literal = (note && run.length >= 3) || (stop > 0 && s.slice(i, stop).includes("\n"));
          if (literal) { out += escHtml(run); i += run.length; continue; }
          if (stop > 0 && stop < end) { let t = s.slice(i + run.length, stop); if (run.length > 1 && /^ .* $/.test(t)) t = t.slice(1, -1); out += "<code>" + escHtml(t) + "</code>"; i = stop + run.length; continue; }
        }
        if (ch === "<") { const r = RAW.exec(rest); if (r) { out += r[0]; i += r[0].length; continue; } }
        let m = rest.startsWith("**") ? ["**", "b"] : rest.startsWith("~~") ? ["~~", "s"] : ch === "*" ? ["*", "i"] : null;
        if (m && /\S/.test(s[i + m[0].length] || "") ) {
          let len = m[0].length, j = close(i + len, m[0], end);
          if (rest.startsWith("***")) {                                  // bold and italics start together: the one that ends last is outside
            const k = close(i + 1, "*", end);
            if (k >= 0 && k + 1 > (j < 0 ? -1 : j + 2)) { m = ["*", "i"]; len = 1; j = k; }
          }
          if (j > i + len && j < end) { out += "<" + m[1] + ">" + parse(i + len, j) + "</" + m[1] + ">"; i = j + len; continue; }
          out += escHtml(m[0]); i += len; continue;                    // no partner: the mark is plain text
        }
        if (m) { out += escHtml(m[0]); i += m[0].length; continue; }     // a mark before a space ("a * b", "* item")
        if (ch === "[") {
          // [text](href): the closing ] that is followed by (
          let depth = 0, k = -1;
          for (let j = i + 1; j < end; j++) {
            if (s[j] === "\\") { j++; continue; }
            if (s[j] === "[") depth++;
            else if (s[j] === "]") { if (depth === 0) { k = j; break; } depth--; }
          }
          if (k > 0 && s[k + 1] === "(") {
            const stop = s.indexOf(")", k + 2);
            const href = stop > 0 && stop < end ? s.slice(k + 2, stop).trim() : "";
            if (href && SAFE_HREF.test(href) && !/[\s"<>]/.test(href)) {
              out += '<a href="' + href.replace(/&(?!amp;)/g, "&amp;") + '">' + parse(i + 1, k) + "</a>"; i = stop + 1; continue;
            }
          }
        }
        out += escHtml(ch); i++;
      }
      return out;
    }
    return tidy(parse(0, s.length));
  }
  // Well-formed tags whatever was typed (a deleted </span>, marks that cross a tag): the browser's parser sorts the
  // nesting, then only WorkFlowy's tags are written back. Dates are held aside so their attributes keep their case.
  function tidy(html) {
    const times = [];
    const held = html.replace(TIME, (t) => { times.push(t); return "\uE000" + (times.length - 1) + "\uE000"; });
    const tpl = document.createElement("template");
    tpl.innerHTML = held;
    const ser = (node) => {
      let out = "";
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { out += n.nodeValue.split(/\uE000(\d+)\uE000/).map((part, i) => (i % 2 ? times[+part] : escHtml(part))).join(""); continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName.toLowerCase(), inner = ser(n);
        if (!inner) continue;                                           // empty formatting is dropped
        if (["b", "i", "s", "code", "u"].includes(tag)) out += "<" + tag + ">" + inner + "</" + tag + ">";
        else if (tag === "a") out += '<a href="' + escHtml(n.getAttribute("href") || "").replace(/"/g, "&quot;") + '">' + inner + "</a>";
        else if (tag === "span") { const c = colorClasses(n.getAttribute("class")); out += c ? '<span class="' + c + '">' + inner + "</span>" : inner; }
        else out += inner;
      }
      return out;
    };
    return ser(tpl.content);
  }

  window.wbOutline = window.wbOutline || {};
  window.wbOutline.namemd = { toMd, fromMd };
})();

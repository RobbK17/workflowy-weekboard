/* Outliner add-on: the Export window, like WorkFlowy's: a line and what's inside it (or the whole outline) as
   Formatted | Markdown | Plain text | OPML | Traverse | Word, with a preview, Download and Copy.

     wbOutline.exporter.open({ root, self, view })   root: a line id (none = the whole outline); view: Document view's view
   Formats:
   - Markdown, as WorkFlowy writes it: the line's name first, then "- " bullets indented two spaces a level,
     "- [ ] " / "- [x] " tasks, "# " headings, "> " notes under their line, **bold**, *italics*, ~~struck~~, `code`,
     [links](…), ==colored or highlighted text==, dates as their text.
   - Formatted: that Markdown shown as a page (Copy puts the formatted page on the clipboard, for Word, Outlook, Teams).
   - Plain text: the same outline with no marks.
   - OPML: WorkFlowy's own form (the line itself on top, names keep their formatting tags, _note, _complete).
   - Traverse: opml.js (a Traverse document).
   - Word: a .docx file (headings, bullets by level, ☐/☑ tasks, notes, bold/italics/strikethrough/code, colors,
     highlights, links). Made here, with no library: a zip of the few XML parts Word needs. */
(function () {
  "use strict";
  const ol = window.wbOutline;
  const namemd = ol.namemd;
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", "#39": "'" };
  const decode = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m;
  });
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const xmlAttr = (s) => esc(s).replace(/\r\n?|\n/g, "&#10;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  const xmlText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  // WorkFlowy's colors (text, highlight) as colors other programs understand
  const TEXT = { red: "D32F2F", orange: "E8710A", yellow: "B08800", green: "2E7D32", teal: "00897B", sky: "0288D1", blue: "1565C0", purple: "7B1FA2", pink: "C2185B", gray: "616161" };
  const BACK = { red: "FFCDD2", orange: "FFE0B2", yellow: "FFF59D", green: "C8E6C9", teal: "B2DFDB", sky: "B3E5FC", blue: "BBDEFB", purple: "E1BEE7", pink: "F8BBD0", gray: "E0E0E0" };
  const HEAD = { h1: 1, h2: 2, h3: 3 };

  /* ---------- the lines to export ---------- */
  function gather(nodes, rootId, keepDone) {
    const byId = new Map(nodes.map((n) => [n.id, n])), kids = new Map();
    for (const n of nodes) { const p = n.parent_id || ""; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(n); }
    for (const l of kids.values()) l.sort((a, b) => (a.priority || 0) - (b.priority || 0));
    const root = rootId ? byId.get(rootId) : null, list = [];
    const walk = (pid, depth) => { for (const n of kids.get(pid) || []) { if (n.completedAt && !keepDone) continue; list.push({ n, depth }); walk(n.id, depth + 1); } };
    walk(root ? root.id : "", 0);
    return { root, list, kids };
  }
  // a name's text in pieces with their formatting: [{ t, b, i, s, u, code, href, c, bc }]
  function runs(raw) {
    const box = document.createElement("template"); box.innerHTML = String(raw || "");
    const out = [];
    const walk = (node, f) => {
      for (const ch of node.childNodes) {
        if (ch.nodeType === 3) { if (ch.nodeValue) out.push({ ...f, t: ch.nodeValue }); continue; }
        if (ch.nodeType !== 1) continue;
        const tag = ch.tagName.toLowerCase(), g = { ...f };
        if (tag === "b" || tag === "strong") g.b = true;
        else if (tag === "i" || tag === "em") g.i = true;
        else if (tag === "s" || tag === "strike" || tag === "del") g.s = true;
        else if (tag === "u") g.u = true;
        else if (tag === "code") g.code = true;
        else if (tag === "a") { const h = ch.getAttribute("href") || ""; if (/^(https?:|mailto:)/i.test(h)) g.href = h; }
        else if (tag === "span" || tag === "mark") {
          for (const c of String(ch.className || "").split(/\s+/)) { let m; if ((m = /^c-([a-z]+)$/.exec(c))) g.c = m[1]; if ((m = /^bc-([a-z]+)$/.exec(c))) g.bc = m[1]; }
        }
        walk(ch, g);
      }
    };
    walk(box.content, {});
    return out;
  }
  const plainOf = (raw) => runs(raw).map((r) => r.t).join("").replace(/\s+/g, " ").trim();
  // Markdown for a name, WorkFlowy style: colors as ==…==, dates as their text, no underline
  function mdOf(raw, note) {
    let md = namemd ? namemd.toMd(String(raw || ""), note ? { note: true } : undefined) : plainOf(raw);
    md = md.replace(/<time\b[^>]*>([\s\S]*?)<\/time>/gi, "$1").replace(/<\/?u>/gi, "")
      .replace(/<span class="colored [^"]*">([\s\S]*?)<\/span>/gi, (m, x) => (x.trim() ? "==" + x + "==" : x));
    return decode(md);
  }

  /* ---------- the text formats ---------- */
  function markdown(g, title) {
    const L = [];
    if (title) { L.push(mdOf(title)); if (g.root && g.root.note) for (const l of mdOf(g.root.note, true).split(/\r?\n/)) L.push("> " + l); L.push(""); }
    for (const { n, depth } of g.list) {
      const text = mdOf(n.name), h = HEAD[n.layoutMode], pad = "  ".repeat(depth);
      if (h && depth === 0) { if (L.length && L[L.length - 1] !== "") L.push(""); L.push("#".repeat(h) + " " + text, ""); }
      else {
        const mark = n.layoutMode === "todo" ? (n.completedAt ? "[x] " : "[ ] ") : h ? "#".repeat(h) + " " : "";
        const body = n.completedAt && n.layoutMode !== "todo" && text ? "~~" + text + "~~" : text;
        L.push(pad + "- " + mark + body);
      }
      if (n.note) for (const l of mdOf(n.note, true).split(/\r?\n/)) L.push(pad + "  > " + l);
    }
    return L.join("\n").replace(/\n{3,}/g, "\n\n") + "\n";
  }
  function plain(g, title) {
    const L = [];
    if (title) { L.push(plainOf(title)); if (g.root && g.root.note) for (const l of decode(String(g.root.note).replace(/<[^>]*>/g, "")).split(/\r?\n/)) L.push(l); L.push(""); }
    for (const { n, depth } of g.list) {
      const pad = "  ".repeat(depth), mark = n.layoutMode === "todo" ? (n.completedAt ? "[x] " : "[ ] ") : "";
      L.push(pad + "- " + mark + plainOf(n.name));
      if (n.note) for (const l of decode(String(n.note).replace(/<[^>]*>/g, "")).split(/\r?\n/)) L.push(pad + "  " + l);
    }
    return L.join("\n") + "\n";
  }
  function wfOpml(g, title, self) {
    const L = ['<?xml version="1.0"?>', '<opml version="2.0">', "  <head>", `    <title>${xmlAttr(title ? plainOf(title) : "Week Board")}</title>`, "  </head>", "  <body>"];
    const tagsOf = (raw) => String(raw || "").replace(/<span class="(colored [^"]*)">/gi, '<mark class="$1">').replace(/<\/span>/gi, "</mark>");
    const line = (n, depth) => {
      const a = [`text="${xmlAttr(tagsOf(n.name))}"`];
      if (n.note) a.push(`_note="${xmlAttr(tagsOf(n.note))}"`);
      if (n.completedAt) a.push('_complete="true"');
      const pad = "    " + "  ".repeat(depth), ch = (g.kids.get(n.id) || []).filter((c) => g.keep || !c.completedAt);
      if (!ch.length) { L.push(`${pad}<outline ${a.join(" ")} />`); return; }
      L.push(`${pad}<outline ${a.join(" ")}>`); for (const c of ch) line(c, depth + 1); L.push(`${pad}</outline>`);
    };
    if (g.root && self !== false) line(g.root, 0);
    else for (const n of (g.kids.get(g.root ? g.root.id : "") || []).filter((c) => g.keep || !c.completedAt)) line(n, 0);
    L.push("  </body>", "</opml>", "");
    return L.join("\n");
  }

  /* ---------- Formatted (a page) ---------- */
  function runsHtml(raw) {
    return runs(raw).map((r) => {
      let h = esc(r.t);
      if (r.code) h = `<code>${h}</code>`;
      if (r.b) h = `<b>${h}</b>`; if (r.i) h = `<i>${h}</i>`; if (r.s) h = `<s>${h}</s>`; if (r.u) h = `<u>${h}</u>`;
      const st = [r.c && TEXT[r.c] ? `color:#${TEXT[r.c]}` : "", r.bc && BACK[r.bc] ? `background:#${BACK[r.bc]}` : ""].filter(Boolean).join(";");
      if (st) h = `<span style="${st}">${h}</span>`;
      if (r.href) h = `<a href="${esc(r.href)}">${h}</a>`;
      return h;
    }).join("");
  }
  function formatted(g, title, limit) {
    const max = limit || Infinity; let shown = 0;
    const kidsOf = (id) => (g.kids.get(id) || []).filter((c) => g.keep || !c.completedAt);
    const inner = (n) => {
      const done = !!n.completedAt;
      let h = runsHtml(n.name) || "&nbsp;";
      if (n.layoutMode === "todo") h = (done ? "\u2611 " : "\u2610 ") + h;
      if (done) h = `<s style="color:#888">${h}</s>`;
      const note = n.note ? `<div style="color:#777;font-size:12px;margin:1px 0 2px;white-space:pre-wrap">${esc(decode(String(n.note).replace(/<[^>]*>/g, "")))}</div>` : "";
      return { h, note };
    };
    const list = (id) => {
      const ks = kidsOf(id); if (!ks.length) return "";
      let out = '<ul style="margin:2px 0;padding-left:22px">';
      for (const n of ks) {
        if (shown++ >= max) break;
        const { h, note } = inner(n), hd = HEAD[n.layoutMode];
        out += `<li>${hd ? `<span style="font-weight:700;font-size:${[0, 20, 17, 15][hd]}px">${h}</span>` : h}${note}${list(n.id)}</li>`;
      }
      return out + "</ul>";
    };
    const H = [];
    if (title) H.push(`<p style="font-size:15px;margin:0 0 10px">${runsHtml(title)}${g.root && g.root.note ? `<span style="display:block;color:#777;font-size:12px;white-space:pre-wrap">${esc(decode(String(g.root.note).replace(/<[^>]*>/g, "")))}</span>` : ""}</p>`);
    let run = [];
    const flush = () => { if (!run.length) return; let out = '<ul style="margin:2px 0;padding-left:22px">'; for (const n of run) { const { h, note } = inner(n); out += `<li>${h}${note}${list(n.id)}</li>`; } H.push(out + "</ul>"); run = []; };
    for (const n of kidsOf(g.root ? g.root.id : "")) {
      if (shown++ >= max) break;
      const hd = HEAD[n.layoutMode];
      if (hd) { flush(); const { h, note } = inner(n); H.push(`<h${hd} style="margin:14px 0 6px">${h}</h${hd}>${note}${list(n.id)}`); }
      else run.push(n);
    }
    flush();
    return H.join("");
  }

  /* ---------- Word (.docx) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) {                                  // files: [[name, string]], stored (no compression)
    const enc = new TextEncoder(), parts = [], dir = [];
    let off = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const [name, text] of files) {
      const nb = enc.encode(name), data = enc.encode(text), c = crc32(data);
      const head = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)]);
      parts.push(head, nb, data);
      dir.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
      off += head.length + nb.length + data.length;
    }
    const dirLen = dir.reduce((t, a) => t + a.length, 0);
    const end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(dirLen), ...u32(off), ...u16(0)]);
    return new Blob([...parts, ...dir, end], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  function docx(g, title) {
    const rels = [];
    const run = (r, grey = "") => {
      const p = [];
      const color = grey || (r.href ? "1565C0" : r.c && TEXT[r.c]);                 // one color only, and in the order Word's format asks for
      if (r.code) p.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>');
      if (r.b) p.push("<w:b/>"); if (r.i) p.push("<w:i/>"); if (r.s) p.push("<w:strike/>");
      if (color) p.push(`<w:color w:val="${color}"/>`);
      if (r.u || r.href) p.push('<w:u w:val="single"/>');
      if (r.bc && BACK[r.bc]) p.push(`<w:shd w:val="clear" w:color="auto" w:fill="${BACK[r.bc]}"/>`);
      const x = `<w:r>${p.length ? `<w:rPr>${p.join("")}</w:rPr>` : ""}<w:t xml:space="preserve">${xmlText(r.t)}</w:t></w:r>`;
      if (!r.href) return x;
      rels.push(r.href);
      return `<w:hyperlink r:id="rLink${rels.length}">${x}</w:hyperlink>`;
    };
    const para = (style, rs, opts = {}) => {
      const pPr = [style ? `<w:pStyle w:val="${style}"/>` : "", opts.num != null ? `<w:numPr><w:ilvl w:val="${Math.min(opts.num, 8)}"/><w:numId w:val="1"/></w:numPr>` : "", opts.ind != null ? `<w:ind w:left="${opts.ind}"/>` : ""].join("");
      return `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ""}${rs}</w:p>`;
    };
    const B = [];
    if (title) { B.push(para("Title", runs(title).map((r) => run(r)).join(""))); if (g.root && g.root.note) for (const l of decode(String(g.root.note).replace(/<[^>]*>/g, "")).split(/\r?\n/)) B.push(para("Note", run({ t: l }))); }
    for (const { n, depth } of g.list) {
      const h = HEAD[n.layoutMode], done = !!n.completedAt;
      const grey = done ? "888888" : "";
      let rs = runs(n.name).map((r) => run(done ? { ...r, s: true } : r, grey)).join("");
      if (n.layoutMode === "todo") rs = run({ t: done ? "\u2611 " : "\u2610 " }) + rs;
      if (h && depth === 0) B.push(para("Heading" + h, rs));
      else B.push(para(h ? "Heading" + Math.min(h + 1, 3) : "ListParagraph", rs, { num: depth }));
      if (n.note) for (const l of decode(String(n.note).replace(/<[^>]*>/g, "")).split(/\r?\n/)) B.push(para("Note", run({ t: l }), { ind: 360 * (depth + 2) }));
    }
    const lvl = Array.from({ length: 9 }, (_, i) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="${["\u2022", "\u25e6", "\u25aa"][i % 3]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${360 * (i + 1)}" w:hanging="360"/></w:pPr></w:lvl>`).join("");
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const style = (id, name, ppr, rpr, based = "Normal") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="${based}"/><w:qFormat/>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}</w:style>`;
    const files = [
      ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
      ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
      ["docProps/core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlText(title ? plainOf(title) : "Week Board")}</dc:title><dc:creator>Week Board</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</dcterms:created></cp:coreProperties>`],
      ["word/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${style("Title", "Title", '<w:spacing w:after="200"/>', '<w:b/><w:sz w:val="40"/>')}${style("Heading1", "heading 1", '<w:keepNext/><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="32"/>')}${style("Heading2", "heading 2", '<w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/>', '<w:b/><w:sz w:val="28"/>')}${style("Heading3", "heading 3", '<w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="2"/>', '<w:b/><w:sz w:val="24"/>')}${style("ListParagraph", "List Paragraph", '<w:spacing w:after="20"/>', "")}${style("Note", "Note", '<w:spacing w:after="40"/>', '<w:color w:val="767676"/><w:sz w:val="18"/>')}</w:styles>`],
      ["word/numbering.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${lvl}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`],
    ];
    const body = B.join("");
    files.push(["word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`]);
    files.push(["word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${rels.map((h, i) => `<Relationship Id="rLink${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xmlAttr(h)}" TargetMode="External"/>`).join("")}</Relationships>`]);
    return zip(files);
  }

  /* ---------- the window ---------- */
  const TABS = [["formatted", "Formatted"], ["markdown", "Markdown"], ["plain", "Plain Text"], ["opml", "OPML"], ["traverse", "Traverse"], ["word", "Word"]];
  const PREVIEW_MAX = 1500;
  let modal = null, state = null;
  function make() {
    modal = document.createElement("div");
    modal.className = "modal wbexp"; modal.hidden = true;
    modal.innerHTML = `<div class="modal-box wbexp-box" role="dialog" aria-modal="true" aria-labelledby="wbExpTitle">
      <div class="sm-head"><h3 id="wbExpTitle">Export</h3><span class="wbexp-what"></span><button type="button" class="wbexp-x" title="Close (Esc)" aria-label="Close (Esc)">&#10005;</button></div>
      <div class="wbexp-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-f="${k}" aria-selected="false">${l}</button>`).join("")}</div>
      <div class="wbexp-prev" tabindex="0"></div>
      <div class="wbexp-foot"><label><input type="checkbox" class="wbexp-done" checked> Include completed lines</label><span class="wbexp-msg" role="status"></span>
        <span class="wbexp-btns"><button type="button" class="wbexp-dl">Download</button><button type="button" class="wbexp-cp">Copy</button></span></div></div>`;
    document.body.appendChild(modal);
    const css = document.createElement("style");
    css.textContent = `.wbexp .wbexp-box{width:min(760px,96vw);display:flex;flex-direction:column;max-height:90vh}
      .wbexp .sm-head{flex:none}   /* head, tabs and foot never shrink: older Chromium (the desktop app) squashed the tab row under a long preview */
      .wbexp .wbexp-what{margin-left:10px;color:var(--muted);font-size:13px;flex:1;text-align:left;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .wbexp .wbexp-tabs{display:flex;flex:none;margin:10px 16px 0;border:1px solid var(--border);border-radius:9px;overflow:hidden}
      .wbexp .wbexp-tabs button{flex:1;font:inherit;font-size:13px;padding:7px 4px;border:0;border-right:1px solid var(--border);background:var(--card);color:var(--text);cursor:pointer}
      .wbexp .wbexp-tabs button:last-child{border-right:0}.wbexp .wbexp-tabs button[aria-selected=true]{background:rgba(127,127,127,.18);font-weight:600}
      .wbexp .wbexp-prev{margin:10px 16px;flex:1;min-height:200px;overflow:auto;border:1px solid var(--border);border-radius:9px;padding:12px 14px;background:var(--bg);color:var(--text)}
      .wbexp .wbexp-prev pre{margin:0;font:12.5px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
      .wbexp .wbexp-prev.doc{background:#fff;color:#222;font:14px/1.5 Calibri,Segoe UI,sans-serif}.wbexp .wbexp-prev.doc a{color:#1565c0}
      .wbexp .wbexp-foot{flex:none;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:0 16px 14px}
      .wbexp .wbexp-foot label{display:flex;gap:6px;align-items:center;font-size:12.5px;color:var(--muted)}.wbexp .wbexp-msg{flex:1;font-size:12px;color:var(--muted)}
      .wbexp .wbexp-btns{display:flex;gap:8px}.wbexp .wbexp-btns button{font:inherit;font-size:13px;padding:6px 16px;border-radius:16px;border:1px solid var(--border);background:var(--card);color:var(--text);cursor:pointer}
      .wbexp .wbexp-btns .wbexp-cp{background:#4ab8ec;border-color:#4ab8ec;color:#fff}`;
    document.head.appendChild(css);
    const $q = (s) => modal.querySelector(s);
    $q(".wbexp-x").onclick = close;
    modal.addEventListener("mousedown", (e) => { if (e.target === modal) close(); });
    modal.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target.closest(".wbexp-tabs")) {
        const i = TABS.findIndex(([k]) => k === state.fmt), j = (i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
        pick(TABS[j][0]); $q(`[data-f="${TABS[j][0]}"]`).focus();
      }
    });
    $q(".wbexp-tabs").onclick = (e) => { const b = e.target.closest("[data-f]"); if (b) pick(b.dataset.f); };
    $q(".wbexp-done").onchange = () => { state.cache = {}; show(); };
    $q(".wbexp-dl").onclick = download;
    $q(".wbexp-cp").onclick = copy;
  }
  const remembered = () => { try { return localStorage.getItem("wbOutline.exportFormat") || "formatted"; } catch (e) { return "formatted"; } };
  async function open(opts = {}) {
    if (!modal) make();
    state = { root: opts.root || null, self: !!opts.self, view: opts.view || "outline", fmt: TABS.some(([k]) => k === remembered()) ? remembered() : "formatted", nodes: null, cache: {} };
    modal.querySelector(".wbexp-what").textContent = "";
    modal.querySelector(".wbexp-msg").textContent = "Reading the outline…";
    modal.querySelector(".wbexp-prev").textContent = "";
    modal.hidden = false;
    modal.querySelector(`[data-f="${state.fmt}"]`).focus();
    markTabs();
    try {
      const r = await window.api("/outline/export?refresh=1" + (state.root ? "&root=" + encodeURIComponent(state.root) : ""));
      if (!state) return;
      state.nodes = r.nodes || [];
      const mins = Math.round((Date.now() - (r.indexTime || Date.now())) / 60000);
      state.note = r.throttled && mins >= 1 ? `From a copy ${mins} min old (WorkFlowy allows one a minute).` : "";
      const root = state.root && state.nodes.find((n) => n.id === state.root);
      modal.querySelector(".wbexp-what").textContent = root ? plainOf(root.name) || "(empty)" : "The whole outline";
      show();
    } catch (e) { modal.querySelector(".wbexp-msg").textContent = "Couldn't read the outline: " + e.message; }
  }
  function close() { if (modal) modal.hidden = true; state = null; }
  function markTabs() { for (const b of modal.querySelectorAll("[data-f]")) b.setAttribute("aria-selected", b.dataset.f === state.fmt ? "true" : "false"); }
  function pick(f) { state.fmt = f; try { localStorage.setItem("wbOutline.exportFormat", f); } catch (e) { /* not remembered */ } markTabs(); show(); }
  const keep = () => modal.querySelector(".wbexp-done").checked;
  function data() {
    const g = gather(state.nodes, state.root, keep()); g.keep = keep();
    return { g, title: g.root ? g.root.name : "" };
  }
  // the text of a text format (cached per format until the checkbox changes)
  function textOf(f) {
    if (state.cache[f] != null) return state.cache[f];
    const { g, title } = data();
    let t;
    if (f === "markdown") t = markdown(g, title);
    else if (f === "plain") t = plain(g, title);
    else if (f === "opml") t = wfOpml(g, title, true);
    else if (f === "traverse") t = ol.opml.build(state.nodes, state.root, { done: keep(), self: state.self, view: state.view }).text;
    return (state.cache[f] = t);
  }
  function show() {
    if (!state || !state.nodes) return;
    const prev = modal.querySelector(".wbexp-prev"), msg = modal.querySelector(".wbexp-msg");
    const { g, title } = data();
    const many = g.list.length > PREVIEW_MAX;
    prev.classList.toggle("doc", state.fmt === "formatted" || state.fmt === "word");
    if (state.fmt === "formatted" || state.fmt === "word") prev.innerHTML = formatted(g, title, PREVIEW_MAX);
    else { const pre = document.createElement("pre"); const t = textOf(state.fmt); pre.textContent = t.length > 200000 ? t.slice(0, 200000) + "\n…" : t; prev.textContent = ""; prev.appendChild(pre); }
    const n = g.list.length + (g.root ? 1 : 0);
    msg.textContent = [`${n} line${n === 1 ? "" : "s"}`, many ? `the preview shows the first ${PREVIEW_MAX}; Download and Copy have them all` : "", state.fmt === "word" ? "Download saves a Word file (.docx)" : "", state.note].filter(Boolean).join(" · ");
  }
  const fileBase = () => { const r = state.root && state.nodes.find((n) => n.id === state.root); return (r ? plainOf(r.name) : "Week Board").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "outline"; };
  function save(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function download() {
    if (!state || !state.nodes) return;
    const f = state.fmt, base = fileBase(), msg = modal.querySelector(".wbexp-msg");
    try {
      if (f === "word") { const { g, title } = data(); save(docx(g, title), base + ".docx"); }
      else if (f === "formatted") { const { g, title } = data(); save(new Blob([`<!doctype html><html><head><meta charset="utf-8"><title>${esc(base)}</title></head><body style="font:15px/1.5 Calibri,Segoe UI,sans-serif;max-width:800px;margin:24px auto;padding:0 16px">${formatted(g, title)}</body></html>`], { type: "text/html" }), base + ".html"); }
      else {
        const t = textOf(f);
        if ((f === "opml" || f === "traverse") && !ol.opml.valid(t)) throw new Error("the OPML didn't check out as XML");
        save(new Blob([t], { type: f === "markdown" ? "text/markdown" : f === "plain" ? "text/plain" : "text/x-opml" }), base + (f === "markdown" ? ".md" : f === "plain" ? ".txt" : f === "traverse" ? " (Traverse).opml" : ".opml"));
      }
      msg.textContent = "Downloaded.";
    } catch (e) { msg.textContent = "Couldn't make the file: " + e.message; }
  }
  async function copy() {
    if (!state || !state.nodes) return;
    const f = state.fmt, msg = modal.querySelector(".wbexp-msg");
    try {
      if (f === "formatted" || f === "word") {
        const { g, title } = data(), html = formatted(g, title);
        const text = markdown(g, title);
        if (window.ClipboardItem && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
        else await navigator.clipboard.writeText(text);
      } else await navigator.clipboard.writeText(textOf(f));
      msg.textContent = "Copied.";
    } catch (e) { msg.textContent = "Couldn't copy: " + e.message; }
  }
  ol.exporter = { open, markdown: (nodes, root, done = true) => { const g = gather(nodes, root, done); return markdown(g, g.root ? g.root.name : ""); }, docx: (nodes, root) => { const g = gather(nodes, root, true); return docx(g, g.root ? g.root.name : ""); } };
})();

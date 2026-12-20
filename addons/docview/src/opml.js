/* Outliner add-on: export for Traverse (the macOS outliner): an .opml file in the form Traverse keeps its own documents
   in (its traverse-* ids, tasks, marks, types, default view, node links), so it opens as a Traverse document.

     wbOutline.opml.exportLines(rootId, opts) -> downloads <name>.opml: what's inside that line (a document), or with
                                                 opts.self the line itself with everything inside it
     wbOutline.opml.exportAll(opts)           -> downloads the whole outline
     wbOutline.opml.build(nodes, rootId, opts) -> the OPML text (nodes: the flat list from GET /outline/export)
   opts: { done: true (keep completed lines), self: false, view: "columns"|"manual"|"outline"|"writer", title }

   How lines map (see Traverse's OPML guide):
   - the line you export is the document: its name is <head><title> and its lines are the top level of <body>
     (the whole outline: "Week Board" and your top-level lines);
   - name -> text, as Markdown (**bold**, *italics*, ~~struck~~, `code`, [links](…)); dates as their text; underline
     dropped; a color or highlight over the whole line -> the line's mark (_mark 1–6), elsewhere dropped;
   - note -> _note (Markdown kept as typed);
   - a task (todo) -> _status unchecked/checked with traverse-done (and done = when it was completed);
   - other completed lines -> traverse-done="true";
   - H1–H3 -> type="heading", quote block -> "quote", code block -> "code", paragraph -> body (no type);
   - each line keeps its id as traverse-id (WorkFlowy's ids are UUIDs already), modified = when it last changed;
   - a new traverse-document-id each export, so a second export is a second document, not a clash;
   - links between lines that are both in the export (a WorkFlowy link, https://workflowy.com/#/…) become Traverse node
     links, traverse://open?document=…&node=…; links to lines outside it stay as they are;
   - the document opens in Traverse in the view you exported from (opts.view: Auto / Manual columns, Outline, Writer). */
(function () {
  "use strict";
  const ol = window.wbOutline;
  const namemd = ol.namemd;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const MARK = { red: 1, orange: 2, yellow: 3, green: 4, teal: 5, sky: 5, blue: 5, purple: 6, pink: 6 };
  const VIEW = { columns: "autoColumns", manual: "manualColumns", outline: "outline", writer: "writer" };
  const TYPE = { h1: "heading", h2: "heading", h3: "heading", "quote-block": "quote", "code-block": "code" };
  const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/\r\n?|\n/g, "&#10;").replace(/\t/g, "&#9;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  // HTML entities -> characters (only entities: anything that looks like a tag is plain text by now)
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", "#39": "'" };
  const decode = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m;
  });
  const plainText = (raw) => decode(String(raw || "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
  const iso = (secs) => (secs ? new Date(secs * (secs < 1e12 ? 1000 : 1)).toISOString() : null);
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

  // a name as Traverse text, plus the mark from a color over the whole line
  function nameOut(raw) {
    let html = String(raw || ""), mark = 0;
    const whole = /^\s*<span class="colored ([^"]*)">([\s\S]*)<\/span>\s*$/.exec(html);
    if (whole && !/<span\b/i.test(whole[2])) {
      const c = /(?:^|\s)(?:bc|c)-([a-z]+)/.exec(whole[1]);
      if (c && MARK[c[1]]) mark = MARK[c[1]];
    }
    let md = namemd ? namemd.toMd(html) : html.replace(/<[^>]*>/g, "");
    md = md.replace(/<time\b[^>]*>([\s\S]*?)<\/time>/gi, "$1")          // a date: its text
      .replace(/<\/?u>/gi, "")                                            // underline: no Markdown for it
      .replace(/<span class="colored [^"]*">|<\/span>/gi, "");            // colors: only as the whole line's mark
    return { text: decode(md), mark };
  }
  const noteOut = (raw) => {
    if (!raw) return "";
    let md = namemd ? namemd.toMd(raw, { note: true }) : String(raw).replace(/<[^>]*>/g, "");
    md = md.replace(/<time\b[^>]*>([\s\S]*?)<\/time>/gi, "$1").replace(/<\/?u>/gi, "").replace(/<span class="colored [^"]*">|<\/span>/gi, "");
    return decode(md);
  };

  function build(nodes, rootId, opts = {}) {
    const keepDone = opts.done !== false;
    const byId = new Map(nodes.map((n) => [n.id, n])), kids = new Map();
    for (const n of nodes) { const p = n.parent_id || ""; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(n); }
    for (const l of kids.values()) l.sort((a, b) => (a.priority || 0) - (b.priority || 0));
    const root = rootId ? byId.get(rootId) : null;
    const title = opts.title || (root ? plainText(root.name) || "Untitled" : "Week Board");
    const docId = uuid(), used = new Set();
    // WorkFlowy links to lines in this export -> Traverse node links (the 12-character short id is the end of the full id)
    const short = new Map();
    for (const n of nodes) if (UUID.test(n.id)) short.set(n.id.replace(/-/g, "").slice(-12).toLowerCase(), n.id.toLowerCase());
    const relink = (t) => t.replace(/https?:\/\/(?:beta\.)?workflowy\.com\/#\/([0-9a-f]{12})\b/gi, (m, sid) => { const id = short.get(sid.toLowerCase()); return id && (!rootId || inside.has(id)) ? `traverse://open?document=${docId}&node=${id}` : m; });
    const inside = new Set();
    if (rootId) { const walk = (id) => { inside.add(id.toLowerCase()); for (const c of kids.get(id) || []) walk(c.id); }; if (byId.has(rootId)) walk(rootId); }
    let count = 0, hasTask = false, hasType = false, hasMark = false, hasNote = false;
    const out = [];
    const line = (n, depth) => {
      if (n.completedAt && !keepDone) return;
      const o = nameOut(n.name), text = relink(o.text), mark = o.mark, note = relink(noteOut(n.note));
      let id = UUID.test(n.id) && !used.has(n.id.toLowerCase()) ? n.id.toLowerCase() : uuid();
      used.add(id);
      const a = [`text="${xml(text)}"`];
      const type = TYPE[n.layoutMode];
      if (type) { a.push(`type="${type}"`); hasType = true; }
      if (note) { a.push(`_note="${xml(note)}"`); hasNote = true; }
      if (mark) { a.push(`_mark="${mark}"`); hasMark = true; }
      if (n.layoutMode === "todo") {
        hasTask = true;
        a.push(`_status="${n.completedAt ? "checked" : "unchecked"}"`);
        if (n.completedAt && iso(n.completedAt)) a.push(`done="${iso(n.completedAt)}"`);
      }
      a.push(`traverse-id="${id}"`, `traverse-done="${n.completedAt ? "true" : "false"}"`, `traverse-expanded="true"`);
      if (iso(n.modifiedAt)) a.push(`modified="${iso(n.modifiedAt)}"`);
      count++;
      const ch = (kids.get(n.id) || []).filter((c) => keepDone || !c.completedAt);
      const pad = "    " + "  ".repeat(depth);
      if (!ch.length) { out.push(`${pad}<outline ${a.join(" ")} />`); return; }
      out.push(`${pad}<outline ${a.join(" ")}>`);
      for (const c of ch) line(c, depth + 1);
      out.push(`${pad}</outline>`);
    };
    if (root && opts.self) line(root, 0);                 // a line: itself, with what's inside it
    else for (const n of kids.get(root ? root.id : "") || []) line(n, 0);
    const defs = [];
    if (hasType) defs.push('      <attribute label="Type" key="type" type="lookup" builtIn="true" divider="false" />');
    if (hasTask) defs.push('      <attribute label="Task" key="_status" type="checkbox" builtIn="true" divider="false" />');
    if (hasMark) defs.push('      <attribute label="Mark" key="_mark" type="lookup" builtIn="true" divider="false" />');
    defs.push('      <attribute label="Note" key="_note" type="string" builtIn="true" divider="false" />');
    const text = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<opml version="2.0">',
      "  <head>",
      `    <title>${xml(title)}</title>`,
      `    <dateCreated>${new Date().toUTCString()}</dateCreated>`,
      `    <traverse-document-id>${docId}</traverse-document-id>`,
      "    <numberingStyle>none</numberingStyle>",
      "    <numberingLevels>all</numberingLevels>",
      `    <traverse-default-view>${VIEW[opts.view] || "outline"}</traverse-default-view>`,
      "    <attributes>", ...defs, "    </attributes>",
      "  </head>",
      "  <body>", ...out, "  </body>",
      "</opml>", "",
    ].join("\n");
    return { text, title, count, hasNote };
  }

  // check it reads back as XML before anyone gets it
  function valid(text) {
    try { const d = new DOMParser().parseFromString(text, "application/xml"); return !d.querySelector("parsererror"); } catch (e) { return false; }
  }
  const fileName = (t) => (String(t).replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "outline") + ".opml";
  function download(text, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/x-opml" }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function run(rootId, opts = {}) {
    const q = "/outline/export?refresh=1" + (rootId ? "&root=" + encodeURIComponent(rootId) : "");
    const r = await window.api(q);
    const b = build(r.nodes || [], rootId || null, opts);
    if (!valid(b.text)) throw new Error("the OPML didn't check out as XML");
    download(b.text, fileName(b.title));
    const mins = Math.round((Date.now() - (r.indexTime || Date.now())) / 60000);
    return { title: b.title, count: b.count, stale: r.throttled && mins >= 1 ? mins : 0 };
  }
  ol.opml = { build, exportLines: (id, opts) => run(id, opts), exportAll: (opts) => run(null, opts), valid };
})();

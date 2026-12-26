/* Document view: numbers about one line and everything inside it, counted from the server's copy of the outline (no
   WorkFlowy request). For the phone's Info view (src/phone.js).

     GET /docview/info?id=<id>  ->  { id, all: numbers, own: numbers, children: [ child ], hidden }
       numbers: { words, chars, noteWords, lines, heads, depth, links, tables, mirrors, tasks, done, secret, changedAt }
         all: the line with everything inside it; own: the line itself (its name and note)
         lines    how many are inside. A table counts as one: its rows and cells only add words
         heads    lines with lines inside them, or styled H1 to H3, as in the Writer view (not the line itself)
         depth    levels under the line;  secret: encrypted texts, which are not in words and characters
         changedAt  when it, or for all anything inside it, was last changed
       child: { id, name, layoutMode, completedAt, mirror, words, lines, rows, children: [ the same, without words ], more }
         more: how many of its children were left out here;  hidden: the same for the line's own children

   A mirrored line's lines are its original's. Nothing is counted twice, and a mirror inside itself ends there. */
"use strict";
const TOP = "None", ID_RE = /^[A-Za-z0-9_-]{1,64}$/, SHOWN = 500, INSIDE = 6;
const TOKEN = /wbenc1\.[A-Za-z0-9_-]{20,}/g, LINK = /<a\s[^>]*href\s*=|(?<!["'=>])https?:\/\/[^\s<>"')\]]+/gi, WORD = /[\p{L}\p{N}]/u;

module.exports = (ctx) => {
  const zero = () => ({ words: 0, chars: 0, noteWords: 0, lines: 0, heads: 0, depth: 0, links: 0, tables: 0, mirrors: 0, tasks: 0, done: 0, secret: 0, changedAt: 0 });
  function textOf(raw, n) {                                          // { words, chars } of a name or note, as you read it
    const secret = (String(raw || "").match(TOKEN) || []).length; n.secret += secret; n.links += (String(raw || "").match(LINK) || []).length;
    const t = ctx.stripHtml(String(raw || "").replace(TOKEN, " ").replace(/<br\s*\/?>/gi, "\n"));
    return { words: t.split(/\s+/).filter((w) => WORD.test(w)).length, chars: [...t.replace(/[\r\n]+/g, "").trim()].length };
  }
  const ownOf = (x) => {
    const n = zero(); if (!x) return n;
    const a = textOf(x.name, n), b = textOf(x.note, n); n.words = a.words + b.words; n.chars = a.chars + b.chars; n.noteWords = b.words; n.changedAt = Number(x.modifiedAt) || 0;
    if (x.layoutMode === "todo") { n.tasks = 1; if (x.completedAt) n.done = 1; }
    if (x.layoutMode === "table") n.tables = 1;
    if (x.mirrorOrigin || (x.mirrorIds && x.mirrorIds.length)) n.mirrors = 1;
    return n;
  };
  const SUM = ["words", "chars", "noteWords", "lines", "heads", "links", "tables", "mirrors", "tasks", "done", "secret"];
  const add = (to, from) => { for (const k of SUM) to[k] += from[k]; to.changedAt = Math.max(to.changedAt, from.changedAt); };

  async function info(req, res) {
    const id = (new URL(req.url, "http://x").searchParams.get("id") || TOP).trim();
    if (!ID_RE.test(id)) return ctx.sendJson(res, 400, { error: "that isn't a node id" });
    try { await ctx.ensureIndex(false); } catch (e) { return ctx.sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message }); }
    const idx = ctx.getIndex(); if (!idx) return ctx.sendJson(res, 503, { error: "The outline copy isn't loaded yet. Try again in a moment." });
    const top = id === TOP ? null : idx.byId.get(id);
    if (id !== TOP && !top) return ctx.sendJson(res, 404, { error: "That line isn't in the server's copy of your outline. It may be new (refresh) or deleted." });
    const src = (x) => (x && x.mirrorOrigin && idx.byId.has(x.mirrorOrigin) ? x.mirrorOrigin : x ? x.id : TOP);
    const kids = (x) => (idx.kids.get(src(x)) || []).slice().sort((a, b) => a.priority - b.priority);
    const branch = new Map();                                        // each line's numbers with everything inside it; walked without recursion, so depth can't matter
    const seen = new Set([src(top)]), order = [], stack = [{ x: top, up: null, table: false }];
    while (stack.length) {
      const f = stack.pop(); f.n = ownOf(f.x); f.under = 0; order.push(f); f.kids = kids(f.x);
      if (f.x) branch.set(f.x.id, f);
      for (const c of f.kids) { const s = src(c); if (seen.has(s)) continue; seen.add(s); stack.push({ x: c, up: f, table: f.table || !!(f.x && f.x.layoutMode === "table") }); }
    }
    for (let k = order.length - 1; k > 0; k--) {                     // the innermost first: each adds itself to the line it is in
      const f = order[k], up = f.up; f.n.depth = f.under;
      if (f.table) { f.n.lines = f.n.heads = f.n.tasks = f.n.done = 0; add(up.n, f.n); continue; }
      if (f.x.layoutMode === "table") f.n.lines = 0;
      const more = { ...f.n, lines: f.n.lines + 1, heads: f.n.heads + (f.x.layoutMode !== "table" && (f.kids.length || /^h[123]$/.test(f.x.layoutMode || "")) ? 1 : 0) };
      add(up.n, more); up.under = Math.max(up.under, f.under + 1);
    }
    const all = order[0].n; all.depth = order[0].under;
    const small = (x) => { const f = branch.get(x.id), table = x.layoutMode === "table"; return { id: x.id, name: x.name, layoutMode: x.layoutMode || "bullets", completedAt: x.completedAt || null, mirror: !!(x.mirrorOrigin || (x.mirrorIds && x.mirrorIds.length)), lines: f ? f.n.lines : 0, ...(table ? { rows: kids(x).length } : {}) }; };
    const list = top && top.layoutMode === "table" ? [] : order[0].kids;
    ctx.sendJson(res, 200, {
      id, all, own: ownOf(top), hidden: Math.max(0, list.length - SHOWN),
      children: list.slice(0, SHOWN).map((x) => { const inside = x.layoutMode === "table" ? [] : kids(x), f = branch.get(x.id); return { ...small(x), words: f ? f.n.words : 0, children: inside.slice(0, INSIDE).map(small), more: Math.max(0, inside.length - INSIDE) }; }),
    });
  }
  return { routes: [{ method: "GET", path: "/docview/info", handler: info }] };
};

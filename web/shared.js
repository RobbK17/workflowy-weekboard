/* What the board and the phone page have in common. Both put this file (and repeats.js, which /capture uses too) at the start of their
   script, so a fix here reaches both. Each page has its own: key, call, callLive (never
   a saved copy), liveNode, entryFree, CAL and calAddDay. */

/* ---------- Dates and plain text ---------- */
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
function keyToDate(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function plain(html) {
  return new DOMParser().parseFromString(html || "", "text/html").body.textContent;
}

/* ---------- Marks in a task's text ---------- */
// An all-day note is a plain bullet on the day marked "!alld" (hidden like the other markers); "!alld1" to "!alld9" also sets its order, lowest first.
const ALLD_RE = /(^|\s)!alld([1-9])?(?=$|[\s.,;!?)<])/i;
const alldMark = (n) => { const m = ALLD_RE.exec(plain(n.name)); return m ? { n: m[2] ? Number(m[2]) : 0, text: "!alld" + (m[2] || "") } : null; };
const stripAlld = (t) => String(t || "").replace(new RegExp(ALLD_RE.source, "gi"), (m, lead) => (lead ? " " : "")).replace(/\s{2,}/g, " ").trim();
// A checklist is a plain bullet marked "!list" (hidden like the other markers): a note with tick boxes. It is never a group card on the board.
const LIST_RE = /(^|\s)!list(?=$|[\s.,;!?)<])/i;
const isChecklist = (n) => LIST_RE.test(plain(n.name));
const PRIO_RE = /(^|\s)!p([1-4])(?=$|[\s.,;!?)<])/i;
const EST_RE = /(^|\s)~(?:(\d{1,2}(?:\.\d{1,2})?)h(?:(\d{1,2})m)?|(\d{1,3})m)(?=$|[\s.,;!?)<])/i;
// Time blocking: "^9am", "^9:30am", "^14:00" in task text schedules it for that time
const TIME_BLOCK_RE = /(^|\s)\^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=$|[\s.,;!?)<])/i;
const PRIO_NAMES = ["Normal", "Urgent", "High", "Medium", "Low"];
const PRIO_RANK = [3.5, 1, 2, 3, 4];                       // no priority sorts between medium and low
function parsePrio(text) { const m = PRIO_RE.exec(String(text || "")); return m ? Number(m[2]) : 0; }
function parseEst(text) {
  const m = EST_RE.exec(String(text || ""));
  if (!m) return 0;
  return m[4] ? Number(m[4]) : Math.round(Number(m[2]) * 60) + Number(m[3] || 0);
}
function parseTimeBlock(text) {
  const m = TIME_BLOCK_RE.exec(String(text || ""));
  if (!m) return null;
  let h = Number(m[2]), mi = Number(m[3] || 0);
  const ampm = (m[4] || "").toLowerCase();
  if (ampm === "pm" && h < 12) h += 12;
  else if (ampm === "am" && h === 12) h = 0;
  if (h > 23 || mi > 59) return null;
  return { h, mi, mins: h * 60 + mi };
}
function timeBlockToken(h, mi) {
  if (h >= 12) return `^${h}:${String(mi).padStart(2, "0")}`;
  return mi ? `^${h}:${String(mi).padStart(2, "0")}am` : `^${h}am`;
}
function fmtMins(m) { const h = Math.floor(m / 60), r = m % 60; return h ? h + "h" + (r ? " " + r + "m" : "") : r + "m"; }
function fmtTime(h, mi) { return new Date(2000, 0, 1, h, mi).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); }
function estToken(m) { const h = Math.floor(m / 60), r = m % 60; return "~" + (h ? h + "h" + (r ? r + "m" : "") : r + "m"); }
function withMarker(raw, re, token) {                     // the stored name with one kind of marker replaced (or removed when token is "")
  // The marker may sit inside formatting (<b>!p1</b>) or follow a non-breaking space, so those count as a boundary too.
  // Every alternative's lead group is widened (TIME_RE has two), and the lead is read from the match itself, since it may be in any group.
  const src = re.source.replaceAll("(^|\\s)", "(^|\\s|>|&nbsp;)");
  const cleared = String(raw || "").replace(new RegExp(src, "gi"), (m) => { const l = /^(?:>|&nbsp;|\s)/.exec(m); return !l ? "" : l[0] === ">" ? ">" : " "; })
    .replace(/<(b|i|u|strong|em|span)[^>]*><\/\1>/gi, "").replace(/\s{2,}/g, " ").trim();
  return token ? `${cleared} ${token}` : cleared;
}
// `text` with its tags of these kinds replaced by the ones in `from` (none there: removed)
function takeMarks(text, from, kinds) {
  return kinds.reduce((t, re) => withMarker(t, re, [...plain(from).matchAll(new RegExp(re.source, "gi"))].map((m) => m[0].trim()).join(" ")), text);
}
const BLK_RE = /(^|\s)!blk(?=$|[\s.,;!?)<])/i;        // marks a block that came from the day template; it is marked done by itself once its time has passed
const LEAD_RE = /(^|\s)!(1[hdw])(?=$|[\s.,;!?)<])/gi;  // early alerts: !1h, !1d, !1w ("<" so a marker inside formatting, <b>!1d</b>, still counts)
const LEADS = [["1h", "1 hour"], ["1d", "1 day"], ["1w", "1 week"]];
function parseLeads(text) { const o = new Set(); for (const m of String(text || "").matchAll(LEAD_RE)) o.add(m[2].toLowerCase()); return LEADS.map((x) => x[0]).filter((c) => o.has(c)); }
const TIME_RE = /(^|\s)@(\d{1,2})(?::(\d{2}))?\s?([ap])\.?m\.?(?=$|[\s.,;!?)<])|(^|\s)@(\d{1,2}):(\d{2})(?=$|[\s.,;!?)<])/i;  // @9am, @9:00am, @09:00, @14:30
// #tags and @people in a task's text: grey and underlined like in WorkFlowy; a click searches for the word. (@2:30pm and @9 are reminder times, not people.)
const WTAG_RE = /(^|[\s(])([#@][A-Za-z_][\w-]*)/g;
function dropRepeat(s) { return String(s || "").replace(REPEAT_RE, (m, lead) => (lead ? " " : "")).replace(/\s{2,}/g, " ").trim(); }

/* ---------- Editing formatted text ---------- */
// WorkFlowy stores formatting as markup inside the text. These helpers let you edit just the visible words.
const entityCache = {};
function decodeEntity(e) {
  return entityCache[e] || (entityCache[e] = new DOMParser().parseFromString(e, "text/html").body.textContent);
}
// Splits stored text into tags (no visible text), <br> (a line break), entities like &amp; and ordinary characters.
function tokenize(raw) {
  const out = [];
  for (const m of String(raw || "").matchAll(/<br\s*\/?>|<[^>]*>|&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);|[\s\S]/gi)) {
    const r = m[0];
    if (/^<br/i.test(r)) out.push({ raw: r, text: "\n" });
    else if (r.length > 1 && r[0] === "<") out.push({ raw: r, text: "" });
    else if (r.length > 1 && r[0] === "&") out.push({ raw: r, text: decodeEntity(r) });
    else out.push({ raw: r, text: r });
  }
  return out;
}
const visibleText = (raw) => (/[<&]/.test(raw || "") ? tokenize(raw).map((t) => t.text).join("") : String(raw || ""));
const escapeMarkup = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Plain typed text, ready to store. WorkFlowy keeps names and notes as HTML, and one stray "<" (even "a < b") makes it show the whole line
// as empty: text with a "<" or something like "&lt;" in it is escaped, everything else ("AT&T") is sent as typed.
const typedText = (s) => (/<|&(?:#|(?:lt|gt|amp|quot|nbsp|copy|reg)\b)/i.test(s) || visibleText(s) !== s ? escapeMarkup(s) : s);
// A page's text (a note) as you read and type it, and back. A "<" that isn't one of WorkFlowy's own tags is text (pages saved before 1.6.19 have it bare).
const LONE_LT = /<(?!\/?(?:a|b|i|u|s|em|strong|del|mark|code|span|time|mention|br|sub|sup)(?:\s(?:"[^"<]*"|'[^'<]*'|[^"'<>])*)?\/?>)/gi;
const pageText = (raw) => visibleText(String(raw || "").replace(LONE_LT, "&lt;"));
const pageStored = (raw, text) => (text === "" ? "" : applyEdit(String(raw || "").replace(LONE_LT, "&lt;"), text));      // formatting it already had is kept
// The stored text to save after the visible words were changed from what visibleText(raw) gave to `next`.
// Plain text is sent as typed. Formatted text keeps its tags: only the words that changed are replaced.
function applyEditCore(raw, next) {
  const toks = tokenize(raw);
  const old = toks.map((t) => t.text).join("");
  if (old === next) return raw;
  if (!toks.some((t) => t.raw !== t.text)) return typedText(next);
  let p = 0;
  while (p < old.length && p < next.length && old[p] === next[p]) p++;
  let s = 0;
  while (s < old.length - p && s < next.length - p && old[old.length - 1 - s] === next[next.length - 1 - s]) s++;
  const delStart = p, delEnd = old.length - s, insert = escapeMarkup(next.slice(p, next.length - s));
  const pureInsert = delStart === delEnd;
  let pos = 0, out = "", inserted = false;
  if (pureInsert && delStart === 0) { out = insert; inserted = true; }   // typing at the very start
  for (const t of toks) {
    if (!t.text.length) { out += t.raw; continue; }          // tags stay where they are
    const a = pos, b = pos + t.text.length;
    pos = b;
    if (!pureInsert && !inserted && a >= delStart) { out += insert; inserted = true; }   // replacing: new words go where the old ones were
    if (a >= delStart && b <= delEnd && !pureInsert) continue;   // a removed character
    out += t.raw;
    if (pureInsert && !inserted && b === delStart) { out += insert; inserted = true; }   // typing continues the formatting of the character before
  }
  if (!inserted) out += insert;
  return visibleText(out) === next ? out : escapeMarkup(next);   // safety net: never save something that reads differently
}
// Dates (a <time> tag) are kept whole: the words around them are edited separately, so an edit before and after a date never pulls words into it.
function applyEdit(raw, next) {
  const spans = [...String(raw || "").matchAll(/<time\b[^>]*>[^<]*<\/time>/gi)];
  if (!spans.length) return applyEditCore(raw, next);
  const parts = []; let at = 0;
  for (const m of spans) { parts.push({ raw: raw.slice(at, m.index) }, { raw: m[0], atom: true }); at = m.index + m[0].length; }
  parts.push({ raw: raw.slice(at) });
  let pos = 0; const pieces = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.atom) { const w = visibleText(p.raw), j = next.indexOf(w, pos); if (!w || j < 0) return applyEditCore(raw, next); pieces.push(next.slice(pos, j)); pos = j + w.length; }
  }
  pieces.push(next.slice(pos));
  let out = "", k = 0;
  for (const p of parts) { if (p.atom) out += p.raw; else out += applyEditCore(p.raw, pieces[k++]); }
  return visibleText(out) === next ? out : applyEditCore(raw, next);
}

/* ---------- WorkFlowy lines ---------- */
const API = "/api/v1";
const WF_LINK = "https://workflowy.com/#/";
// A WorkFlowy link ends in the node's short id (12 characters); a full id may also be pasted.
function parseNodeLink(text) {
  const t = String(text || "").trim();
  const full = t.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (full) return full[0].toLowerCase();
  const all = [...t.matchAll(/(?:^|[^0-9a-f])([0-9a-f]{12})(?![0-9a-f])/gi)];
  return all.length ? all[all.length - 1][1].toLowerCase() : "";
}
const liveName = async (n) => { const l = await liveNode(n); return l ? l.name : n.name || ""; };
// WorkFlowy's mirror call needs a day's real line id, not "2026-12-21": look it up, or make the day the way adding a task does
async function dayLineId(k) {
  if (!ISO_DAY.test(k)) return k;
  try { const r = await call("GET", `/nodes/${k}`); const nd = r && (r.node || r); if (nd && nd.id && nd.id !== k) return nd.id; } catch (e) { /* not made yet */ }
  const made = await call("POST", "/nodes", { parent_id: k, name: "·", position: "bottom" });
  const ph = made && made.item_id;
  if (!ph) throw new Error("That day isn't in WorkFlowy yet, and it couldn't be made.");
  let dayId = "";
  try { const r = await call("GET", `/nodes/${ph}`); const nd = r && (r.node || r); if (nd && nd.parent_id && nd.parent_id !== k) dayId = nd.parent_id; } finally { await call("DELETE", `/nodes/${ph}`).catch(() => {}); }
  if (!dayId) throw new Error("Couldn't find that day's line in WorkFlowy.");
  return dayId;
}

/* ---------- Mirrors, and lines that hold a file ---------- */
const canMirror = () => document.documentElement.dataset.mirrors !== "off";
function mirrorOrigin(n) { const m = n && n.data && n.data.mirror; return m && typeof m.origin_id === "string" && m.origin_id ? m.origin_id : ""; }
function mirrorCount(n) { const m = n && n.data && n.data.mirror; return m && Array.isArray(m.mirror_ids) ? m.mirror_ids.length : 0; }
const isMirror = (n) => !!mirrorOrigin(n);
/* Lines that hold a file. WorkFlowy's API doesn't say so, so a line counts when its whole text is a file name
   ("Budget.xlsx"): it gets a 📎 that opens the line in WorkFlowy, where the file is, and a warning before it is deleted,
   because Undo brings back the text but not the file. The standalone app keeps files itself (window.wbFiles, its add-on). */
const FILE_LINE = /^[^\\/:*?"<>|\r\n]{1,200}\.(?:pdf|docx?|dotx?|xlsx?|xlsm|xltx|csv|tsv|pptx?|potx|odt|ods|odp|rtf|txt|md|pages|numbers|key|png|jpe?g|gif|webp|bmp|tiff?|heic|svg|ico|psd|ai|mp3|m4a|wav|flac|ogg|mp4|m4v|mov|avi|mkv|webm|zip|7z|rar|gz|tar|json|xml|html?|eml|msg|ics|vsdx?|one|epub|dwg)$/i;
const isFileLine = (n) => document.documentElement.dataset.storage !== "local" && !!n && !n.pending && FILE_LINE.test(plain(n.name || "").replace(/(?:^|\s)[#@!][^\s.]+(?=\s|$)/g, " ").trim());
const fileRow = (n) => (window.wbFiles && n && !n.pending ? window.wbFiles.row(n) : null);
function fileClip(n) {
  if (!n || !n.id || !isFileLine(n)) return null;
  const a = document.createElement("a");
  a.className = "fclip"; a.href = "https://workflowy.com/#/" + String(n.id).slice(-12); a.target = "_blank"; a.rel = "noopener"; a.draggable = false;
  a.textContent = "📎"; a.title = "This looks like a file: open the line in WorkFlowy"; a.setAttribute("aria-label", "Open this file's line in WorkFlowy");
  for (const ev of ["click", "mousedown", "dblclick"]) a.addEventListener(ev, (e) => e.stopPropagation());
  return a;
}
// Files among these lines and everything inside them (the server's copy knows the lines that aren't loaded here)
async function fileWarning(nodes) {
  if (document.documentElement.dataset.storage === "local") return "";
  const names = [], walk = (n) => { if (mirrorOrigin(n)) return; if (isFileLine(n)) names.push(plain(n.name).trim()); (n.children || []).forEach(walk); };
  nodes.forEach(walk);
  let count = names.length, list = names;
  let unknown = false;
  try {
    const r = await fetch("/filelines", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: nodes.map((n) => n.id) }), signal: AbortSignal.timeout(3000) });
    if (r.ok) { const j = await r.json(); unknown = !!j.unknown; if (j.count > count) { count = j.count; list = j.names; } }
  } catch (e) { unknown = true; /* the lines on this page are all we know */ }
  if (!count) return unknown ? "Couldn't check for attached files inside. Undo brings back the lines' text, but not files." : "";
  const shown = list.slice(0, 3).map((x) => `“${x.slice(0, 60)}”`).join(", ") + (count > 3 ? ` and ${count - 3} more` : "");
  return count === 1 ? `${shown} looks like an attached file. Undo brings back the line's text, but not the file.` : `These look like attached files: ${shown}. Undo brings back the lines' text, but not the files.`;
}

/* ---------- The order of a day ---------- */
function entryId(e) { return e.kind === "group" ? e.b.id : e.n.id; }
function placeManual(sorted, order) {
  const free = [], rest = [];
  let at = -1;
  for (const e of sorted) {
    if (entryFree(e)) { if (at < 0) at = rest.length; free.push(e); }
    else rest.push(e);
  }
  if (at < 0) return sorted;
  if (!order || !order.length) { rest.splice(at, 0, ...free); return rest; }
  // Locked rows keep clock and priority order. Free rows sit where the save put them,
  // including in a gap between two time blocks.
  const lockedIds = new Set(rest.map(entryId));
  const freeById = new Map(free.map((e) => [entryId(e), e]));
  const result = [];
  let li = 0;
  const used = new Set();
  for (const id of order) {
    if (lockedIds.has(id)) {
      const idx = rest.findIndex((e) => entryId(e) === id);
      if (idx >= li) while (li <= idx) result.push(rest[li++]);
    } else if (freeById.has(id) && !used.has(id)) {
      result.push(freeById.get(id));
      used.add(id);
    }
  }
  if (li < rest.length) {
    const extra = rest.slice(li);
    let insertAt = result.length;
    if (li > 0) {
      const anchor = entryId(rest[li - 1]);
      const ai = result.findIndex((e) => entryId(e) === anchor);
      insertAt = ai < 0 ? result.length : ai + 1;
    }
    result.splice(insertAt, 0, ...extra);
  }
  const leftovers = free.filter((e) => !used.has(entryId(e)));
  if (leftovers.length) {
    leftovers.sort((a, b) => a.p - b.p || a.s - b.s);
    let insertAt = result.length;
    if (at === 0) insertAt = 0;
    else {
      const anchor = entryId(rest[at - 1]);
      const ai = result.findIndex((e) => entryId(e) === anchor);
      insertAt = ai < 0 ? result.length : ai + 1;
    }
    result.splice(insertAt, 0, ...leftovers);
  }
  return result;
}

/* ---------- Calendar events, by day ---------- */
function calSplit(ev) {                                   // a timed event as one piece per local day, in minutes since that day's midnight
  const out = [], end = Math.max(ev.end, ev.start + 15 * 60000);
  let d = new Date(ev.start); d.setHours(0, 0, 0, 0);
  for (let guard = 0; guard < 14 && d.getTime() < end; guard++) {
    const next = new Date(d); next.setDate(next.getDate() + 1);
    const s = Math.max(ev.start, d.getTime()), e = Math.min(end, next.getTime());
    if (e > s) { const sd = new Date(s), ed = new Date(e); out.push({ k: key(d), s: sd.getHours() * 60 + sd.getMinutes(), e: e >= next.getTime() ? 1440 : ed.getHours() * 60 + ed.getMinutes() }); }
    d = next;
  }
  return out;
}
function calBuild(events, from, to) {
  const by = {}; for (const c of CAL.cals) by[c.id] = c;
  for (let k = from, g = 0; k <= to && g < 70; k = calAddDay(k, 1), g++) { CAL.days[k] = { all: [], timed: [] }; CAL.loaded[k] = Date.now(); }
  for (const ev of events) {
    const c = by[ev.cal] || {}, base = { id: ev.id, title: ev.title, loc: ev.loc || "", busy: ev.busy !== false, color: c.color || "#4285f4", cal: c.name || "" };
    if (ev.allDay) { for (let k = ev.startKey, g = 0; k <= ev.endKey && g < 70; k = calAddDay(k, 1), g++) if (CAL.days[k] && k >= from && k <= to) CAL.days[k].all.push(base); }
    else for (const seg of calSplit(ev)) if (CAL.days[seg.k] && seg.k >= from && seg.k <= to) CAL.days[seg.k].timed.push({ ...base, s: seg.s, e: seg.e });
  }
  for (let k = from, g = 0; k <= to && g < 70; k = calAddDay(k, 1), g++) CAL.days[k].timed.sort((a, b) => a.s - b.s || a.e - b.e);
}

/* ---------- Add-on hooks for Pages ---------- */
/* The Notes window has its own places for add-ons (the Markdown add-on uses them; the phone page has the same ones):
     wbNotes.mount((ctx) => { ... })     runs once the window exists. ctx: { text (the note's <textarea>), bar (a hidden strip above it),
                                         view (a hidden area in its place), box (the editor column),
                                         refreshList() (redraws the list, e.g. after a snippet setting changes) }
     wbNotes.onState((s) => { ... })     runs whenever the open note or its state changes (not on every keystroke).
                                         s: { shown (window open), id, rev (changes each time a note is loaded or unlocked), readOnly,
                                         locked (has encrypted text that is still locked), whole (all of it is encrypted), unlocked (readable ⟦ ⟧ text is open) }
     wbNotes.snippet((text, note) => text)   rewrites the preview line shown for a note in the list (shown text only, never saved)
   With nothing registered these do nothing. A failing hook is logged and skipped. */
const wbNotes = (() => {
  const mounts = [], states = [], snips = []; let ctx = null, last = "";
  const safe = (fn, ...a) => { try { return fn(...a); } catch (e) { console.error("Add-on notes hook failed:", e); } };
  return {
    mount(fn) { if (typeof fn !== "function") return; if (ctx) safe(fn, ctx); else mounts.push(fn); },
    onState(fn) { if (typeof fn === "function") states.push(fn); },
    snippet(fn) { if (typeof fn === "function") snips.push(fn); },
    start(c) { ctx = c; for (const fn of mounts.splice(0)) safe(fn, ctx); },
    state(s) { if (!states.length) return; const sig = JSON.stringify(s); if (sig === last) return; last = sig; for (const fn of states) safe(fn, s); },
    shorten(text, note) { for (const fn of snips) { const r = safe(fn, text, note); if (typeof r === "string") text = r; } return text; },
  };
})();

/* ---------- Undo ---------- */
// WorkFlowy asked to wait (429): wait as long as it says, a few times, instead of stopping halfway. (After that retryAfter is 0, so a
// patient() around this one doesn't start waiting all over.)
async function patient(fn) {
  for (let k = 0; ; k++) {
    try { return await fn(); }
    catch (e) { if (!e.retryAfter) throw e; if (k >= 3) { e.retryAfter = 0; throw e; } await new Promise((r) => setTimeout(r, Math.min(15, e.retryAfter) * 1000 + 200)); }
  }
}
// Where lines were among their siblings before a move or delete, so Undo puts them back there and not at the end. items: [{ id, parent }].
async function keepPlaces(items) {
  const read = async (p) => { const d = await patient(() => call("GET", `/nodes?parent_id=${encodeURIComponent(p)}`)); return ((d && d.nodes) || []).slice().sort((a, b) => a.priority - b.priority).map((n) => n.id); };
  const was = new Map(), came = new Map(); let now = new Map();
  for (const p of new Set(items.map((i) => i.parent).filter(Boolean))) { try { was.set(p, await read(p)); } catch (e) { /* not known: Undo puts it at the end */ } }
  return {
    begin() { now = new Map(); },                            // each Undo looks at the list as it is then
    async at(p, id) {                                        // the position to give it; null when it is there already
      const old = was.get(p), i = old ? old.indexOf(id) : -1; if (i < 0) return "bottom";
      try { if (!now.has(p)) now.set(p, await read(p)); } catch (e) { return "bottom"; }
      const list = now.get(p), find = (x) => list.indexOf(came.get(x) || x);
      if (find(id) >= 0) return null;
      for (let j = i - 1; j >= 0; j--) { const k = find(old[j]); if (k >= 0) return k + 1; }
      for (let j = i + 1; j < old.length; j++) { const k = find(old[j]); if (k >= 0) return k; }
      return "bottom";
    },
    put(p, id, pos, newId) {                                 // it is back (a deleted line under a new id)
      if (newId) came.set(id, newId);
      const list = now.get(p); if (list) list.splice(pos === "bottom" ? list.length : pos, 0, newId || id);
    },
    async back(p, id) {                                      // moves one line back
      const pos = await this.at(p, id); if (pos === null) return;
      await patient(() => call("POST", `/nodes/${id}/move`, { parent_id: p, position: pos })); this.put(p, id, pos);
    },
  };
}
// A copy of a node and everything under it, so a delete can be undone (the restored copy gets new ids). Up to 300 lines and 12 levels:
// `truncated` says that there was more, and the message with the Undo button says so too.
async function snapshotTree(n) {
  const budget = { left: 300, cut: false };
  const walk = async (node, depth) => {
    const snap = { name: node.name, note: node.note || "", layoutMode: (node.data && node.data.layoutMode) || "bullets", completedAt: node.completedAt || null, files: (node.data && node.data.files) || null, children: [] };
    const data = await callLive("GET", `/nodes?parent_id=${node.id}`);
    const kidsList = ((data && data.nodes) || []).slice().sort((a, b) => a.priority - b.priority);
    if (depth >= 12) { if (kidsList.length) budget.cut = true; return snap; }
    for (const c of kidsList) {
      if (budget.left <= 0) { budget.cut = true; break; }
      budget.left--;
      snap.children.push(await walk(c, depth + 1));
    }
    return snap;
  };
  const top = await walk(n, 0);
  top.truncated = budget.cut;
  return top;
}
// What it has made is noted on the copy itself: after a failure, calling it again goes on where it stopped instead of adding lines twice.
async function restoreTree(parent, s, run, position) {
  run = run || patient;
  const body = { parent_id: parent, name: s.name, layoutMode: s.layoutMode, position: position === undefined || position === null ? "bottom" : position };
  if (s.note) body.note = s.note;
  if (s.files) body.files = s.files;                       // standalone: its files come back with it
  if (!s.madeId) { const res = await run(() => callLive("POST", "/nodes", body)); s.madeId = res && res.item_id; }
  const id = s.madeId; if (!id) throw new Error("WorkFlowy didn't confirm the restored line.");
  if (s.completedAt && !s.madeDone) { await run(() => callLive("POST", `/nodes/${id}/complete`)); s.madeDone = true; }
  for (const c of s.children) await restoreTree(id, c, run);
  return id;
}

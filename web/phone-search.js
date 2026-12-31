// Search the whole outline (the same server search the desktop uses). Tap a result to open it.
let searchSeq = 0;
// text with the words that were searched for in bold
function boldTerms(el, text, terms) {
  const low = text.toLowerCase(); let at = 0;
  if (low.length === text.length) while (at < text.length) {
    let from = -1, len = 0; for (const t of terms) { const i = low.indexOf(t, at); if (i !== -1 && (from === -1 || i < from || (i === from && t.length > len))) { from = i; len = t.length; } }
    if (from === -1) break;
    const b = document.createElement("b"); b.textContent = text.slice(from, from + len); el.append(text.slice(at, from), b); at = from + len;
  }
  el.append(text.slice(at));
}
// The last searches that were used (see use() in openSearch), newest first; kept on this phone only
const pastSearches = () => { try { const l = JSON.parse(store.get("searches", "[]")); return Array.isArray(l) ? l.filter((x) => typeof x === "string" && x) : []; } catch (e) { return []; } };
const forgetSearch = (q) => { const l = pastSearches().filter((x) => x.toLowerCase() !== q.toLowerCase()); store.set("searches", JSON.stringify(l)); return l; };
const keepSearch = (q) => { q = q.trim(); if (q) store.set("searches", JSON.stringify([q, ...forgetSearch(q)].slice(0, 10))); };
// For a document (Document view): { onHit(hit): what a tap on a result does, id, name: the document to search in first, if it isn't everything }.
// Without it, a result is opened on the week board's own list.
// Search without a connection: the lines saved on this phone (the four weeks, the lists it kept, and an add-on's, window.wbSaved:
// { lines(), kids(id) }; a line's where() gives the ids and names of the levels above it), matched as the server does it. Answers like /search, with saved: true.
async function searchSaved(p) {
  const all = new Map(), up = new Map(), lists = { ...Object.fromEntries(Object.entries(kept).map(([k, v]) => [k, v.nodes])), ...offDays };
  for (const op of offQueue) if (op.t === "add" && !lists[op.parent] && isTmp(op.parent)) lists[op.parent] = [];
  for (const k in lists) for (const n of materialize(k, lists[k])) if (!all.has(n.id)) { all.set(n.id, n); up.set(n.id, k); }
  const names = new Map([inbox, notesLoc, listsLoc].filter(Boolean).map((x) => [x.id, x.name])), lines = new Map();
  for (const [id, n] of all) {
    const where = () => { const ids = [], path = []; for (let q = up.get(id); q && !ids.includes(q); q = up.get(q)) { ids.unshift(q); path.unshift(ISO_DAY.test(q) ? dayText(q) : (all.get(q) || {}).name || names.get(q) || "…"); } return { ids, path }; };
    lines.set(id, { id, name: n.name || "", note: n.note || "", done: !!n.completedAt, todo: !!(n.data && n.data.layoutMode === "todo"), where });
  }
  if (window.wbSaved) try { for (const l of await window.wbSaved.lines()) { const had = lines.get(l.id); if (!had) lines.set(l.id, l); else { const mine = had.where; had.where = () => { const a = mine(), b = l.where(); return b.path.length > a.path.length ? b : a; }; } } } catch (e) { console.error("Saved lines failed:", e); }
  const text = (x) => (/[<&]/.test(x) ? plain(x) : x);                  // plain() is slow for thousands of lines
  const yes = [], no = []; for (const m of String(p.q || "").toLowerCase().matchAll(/(-?)"([^"]*)"?|(-?)(\S+)/g)) { const t = (m[2] !== undefined ? m[2] : m[4]).trim(); if (t) ((m[1] || m[3]) === "-" ? no : yes).push(t); }
  const hits = yes.length ? [...lines.values()].filter((l) => {
    if (p.done === "0" && l.done) return false;
    const t = (text(l.name) + (p.notes === "0" ? "" : "\n" + text(l.note))).replace(TOKEN, " ").toLowerCase(); return yes.every((x) => t.includes(x)) && !no.some((x) => t.includes(x));
  }).map((l) => ({ ...l, ...l.where(), where: undefined })) : [];
  const here = p.in ? hits.filter((l) => l.ids.includes(p.in)) : hits, from = Number(p.offset) || 0;
  return { total: here.length, hits: here.slice(from, from + Number(p.limit)).map((l) => ({ ...l, name: plain(l.name), path: l.path.map(plain) })), terms: yes, everywhere: hits.length, saved: true };
}
async function searchAny(p) {
  if (navigator.onLine !== false) try { return await getJson("/search?" + new URLSearchParams(p)); } catch (e) { if (!netFail(e)) throw e; }
  return searchSaved(p);
}
function openSearch(term, page) {
  openSheet((s) => {
    head(s, "Search", "Words match anywhere in a task or its note. Use “quotes” for a phrase.");
    const inp = document.createElement("input"); inp.type = "search"; inp.value = term || ""; inp.placeholder = page && page.id ? "Search" : "Search your outline"; inp.setAttribute("autocapitalize", "off"); inp.setAttribute("aria-label", "Search");
    let here = !!(page && page.id); const seg = document.createElement("div"), sides = [["This document", true], ["Everything", false]].map(([label, v]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = () => side(v); seg.append(b); return [b, v]; });
    seg.className = "sseg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Where to search");
    const press = () => { for (const [b, v] of sides) b.setAttribute("aria-pressed", String(v === here)); }, side = (v) => { if (here === v) return; here = v; press(); clearTimeout(timer); run(); }; press();
    const box = document.createElement("div"), drop = document.createElement("button"), past = document.createElement("div"); box.className = "sbox"; drop.type = "button"; drop.textContent = "▾"; drop.setAttribute("aria-label", "Earlier searches"); past.className = "spast"; box.append(inp, drop);
    /* A search is kept when it is done with: a result is tapped, the keyboard's search key or its ✓ is pressed, Search is closed, or
       other words are typed instead. Except for the search key, only one that found something. Going on with a word that was
       kept here ("pai", then "paint") takes its place, so the list has no halves of words. */
    let best = "", mine = "", typed = false; const low = (x) => x.toLowerCase();
    const use = (q) => {
      q = q.trim(); if (!q) return; if (mine && low(q) !== low(mine) && low(q).startsWith(low(mine))) forgetSearch(mine);
      if (low(q) !== low(mine)) mine = pastSearches().some((x) => low(x) === low(q)) ? "" : q; keepSearch(q); if (drop.isConnected && !s.classList.contains("past")) drop.hidden = false;
    };
    const leave = () => { if (typed && best && low(inp.value.trim()) === low(best)) use(best); }; inp.onblur = leave; sheetLeft = leave;
    const showPast = (on) => {
      const l = pastSearches(); on = on && l.length > 0; drop.hidden = !l.length; drop.setAttribute("aria-expanded", String(on)); s.classList.toggle("past", on); past.remove(); past.textContent = ""; if (!on) return;
      const b = (cls, text, fn) => { const x = document.createElement("button"); x.type = "button"; x.className = cls; x.textContent = text; x.onclick = fn; return x; };
      for (const q of l) { const row = document.createElement("div"), x = b("sx", "✕", () => { forgetSearch(q); best = ""; showPast(true); }); x.setAttribute("aria-label", "Forget " + q); row.append(b("st", q, () => { leave(); inp.value = q; best = ""; showPast(false); clearTimeout(timer); run(); }), x); past.append(row); }
      past.append(b("sall", "Clear all", () => { store.set("searches", "[]"); best = ""; showPast(false); })); box.after(past);
    };
    drop.onclick = () => showPast(!s.classList.contains("past")); past.onmousedown = drop.onmousedown = (e) => e.preventDefault();      // the keyboard stays as it is
    const out = document.createElement("div"); out.className = "sres"; s.classList.add("srch");
    const done = document.createElement("button"); done.type = "button"; done.className = "sbtn cancel"; done.textContent = "Close"; done.onclick = closeSheet;
    const incl = document.createElement("label"); incl.className = "sub"; const opt = document.createElement("div"), found = document.createElement("b"); opt.className = "sopt"; found.setAttribute("role", "status"); opt.append(incl, found);      // found: how many match, also those not listed
    const inclCb = document.createElement("input"); inclCb.type = "checkbox"; inclCb.checked = store.get("searchDone", "0") === "1";       // off by default, remembered on this phone
    incl.append(inclCb, "Include completed");
    inclCb.onchange = () => { store.set("searchDone", inclCb.checked ? "1" : "0"); run(); };
    s.append(box, ...(here ? [seg] : []), opt, out, done); showPast(false);
    let timer = null; const count = (r) => { found.textContent = r.total ? r.total.toLocaleString() + " found" : ""; };
    const run = async () => {
      const q = inp.value.trim(), my = ++searchSeq, inside = here; out.textContent = ""; found.textContent = "";
      if (!q) return;
      const m = document.createElement("div"); m.className = "sub"; m.textContent = "Searching…"; out.appendChild(m);
      try {
        const PAGE = 30, get = (offset) => searchAny({ q, limit: String(PAGE), offset: String(offset), done: inclCb.checked ? "1" : "0", todos: "0", notes: "1", ...(inside ? { in: page.id } : {}) }), r = await get(0);
        if (my !== searchSeq) return; out.textContent = ""; count(r);
        if (r.saved) { const x = document.createElement("div"); x.className = "sub"; x.textContent = "No connection: searching only what is saved on this phone."; out.append(x); }
        if (r.total) { best = q; if (typed && document.activeElement !== inp) use(q); }      // the ✓ was pressed before the results were there
        if (!r.total && inside && r.everywhere) {                    // nothing here, but there is elsewhere
          const e = document.createElement("div"), b = document.createElement("button"); e.className = "sub"; e.textContent = `${inclCb.checked ? "No matches" : "No open matches"} in ${page.name}.`;
          b.type = "button"; b.className = "sbtn"; b.style.cssText = "color:var(--accent);font-weight:600"; b.textContent = `Search everything (${r.everywhere.toLocaleString()} ${r.everywhere === 1 ? "match" : "matches"})`; b.onclick = () => side(false); out.append(e, b); return;
        }
        if (!r.total) { const e = document.createElement("div"); e.className = "sub"; e.textContent = inclCb.checked ? "No matches." : "No open matches. Tick Include completed to search finished tasks too."; out.appendChild(e); return; }
        const ids = new Set();
        const list = (r, offset) => { for (const h of r.hits) {
          if (ids.has(h.id)) continue; ids.add(h.id);                // the outline changed in between, and this one moved down
          const row = document.createElement("div"); row.className = "sbtn hit"; row.dataset.n = ids.size; row.style.cssText = "text-align:left;white-space:normal";
          const t = document.createElement("div"), words = shown(dropRepeat(dropLeads(h.name))) || "(empty)"; if (h.todo) t.append(icoPart(h.done ? "☑" : "☐"), " "); else if (page) t.textContent = "• "; if (page) boldTerms(t, words, r.terms || []); else t.append(words);
          if (h.mirror || h.mirrors) { const mt = mirrorTagEl({ data: { mirror: h.mirror ? { origin_id: "x" } : { mirror_ids: Array(h.mirrors).fill("x") } } }); if (mt) t.appendChild(mt); }
          { const fc = fileClip(h); if (fc) t.prepend(fc); }
          const pth = document.createElement("div"); pth.className = "sub"; pth.textContent = (h.path || []).map(shown).join(" › ") || "Top level";
          row.append(t, pth); row.onclick = () => (use(q), page ? page.onHit(h) : zoomInto({ id: h.id, name: h.name }));
          out.appendChild(row);
        }
        const next = offset + r.hits.length; if (!r.hits.length || next >= r.total) return;
        const b = document.createElement("button"), label = `Show ${Math.min(PAGE, r.total - next)} more`; let err = null; b.type = "button"; b.className = "sbtn more"; b.textContent = label; b.onmousedown = (e) => e.preventDefault(); out.append(b);
        b.onclick = async () => {
          b.disabled = true; b.textContent = "Searching…"; if (err) err.remove();
          try { const m = await get(next); if (my !== searchSeq) return; b.remove(); count(m); list(m, next); }
          catch (e) { if (my !== searchSeq) return; b.disabled = false; b.textContent = label; err = document.createElement("div"); err.className = "sub"; err.textContent = "Couldn't search: " + e.message; b.before(err); }
        }; };
        list(r, 0);
      } catch (e) { if (my === searchSeq) { out.textContent = ""; const x = document.createElement("div"); x.className = "sub"; x.textContent = "Couldn't search: " + e.message; out.appendChild(x); } }
    };
    inp.oninput = () => { const v = low(inp.value.trim()); if (typed && best && (!v || !(low(best).startsWith(v) || v.startsWith(low(best))))) { use(best); best = ""; } typed = true; showPast(false); clearTimeout(timer); timer = setTimeout(run, 350); };
    inp.onkeydown = (e) => { if (e.key === "Enter") { use(inp.value); showPast(false); clearTimeout(timer); run(); } };
    if (term) run();
    setTimeout(() => { if (!term) inp.focus(); }, 50);
  });
}

// set, change or remove an @time reminder: it is kept in the task's text, the same way the desktop board does
function openReminder(n) {
  openSheet((s) => {
    const cur = timeOf(plain(n.name)), w = whereIs(n.id), tk = key(today());
    head(s, cur ? "Change reminder" : "Set a reminder", shown(n.name));
    const curLeads = parseLeads(plain(n.name));
    const lead = document.createElement("div"); lead.className = "sub"; lead.textContent = "Also remind me before:"; 
    const lcs = LEADS.map(([c, label]) => { const l = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.value = c; cb.checked = curLeads.includes(c); l.style.cssText = "display:inline-flex;gap:4px;align-items:center;margin-right:14px"; l.append(cb, label); lead.appendChild(document.createElement("br")); lead.appendChild(l); return cb; });
    const picked = () => lcs.filter((c) => c.checked).map((c) => c.value);
    const set = async (hhmm, leadsOv) => {
      closeSheet();
      const leads = leadsOv !== undefined ? leadsOv : picked();
      const change = (t) => { const rep = parseRepeat(plain(t)), base = [TIME_RE, LEAD_RE, REPEAT_RE].reduce((x, re) => withMarker(x, re, ""), t); return `${base}${hhmm ? " @" + hhmm : ""}${leads.map((c) => " !" + c).join("")}${rep ? " " + rep.token.trim() : ""}`.trim(); };      // links and formatting stay; removing the reminder removes its early alerts too (the caller passes none)
      try {
        const undo = await markLine(n, change, [TIME_RE, LEAD_RE]); err(""); draw();
        pushUndo(hhmm ? `Reminder set for ${fmtTime(+hhmm.slice(0, 2), +hhmm.slice(3))}` : leads.length ? "Early alerts saved" : "Reminder removed", undo);
      } catch (e) { err(e.message); }
    };
    if (w && w.day === tk) for (const [label, mins] of [["In 30 minutes", 30], ["In 1 hour", 60]]) sbtn(s, label, () => { const d = new Date(Date.now() + mins * 60000); if (key(d) !== key(new Date())) { toast("That's after midnight. Move the task to tomorrow first, then set the time."); return; } set(`${pad(d.getHours())}:${pad(d.getMinutes())}`); });
    else if (w && w.day && !ISO_DAY.test(w.day)) { const p = document.createElement("div"); p.className = "sub"; p.textContent = "This task isn't on a day yet. The reminder goes off on the day you move it to."; s.appendChild(p); }
    else if (w && w.day) { const p = document.createElement("div"); p.className = "sub"; p.textContent = "The reminder goes off at that time on " + dayText(w.day) + "."; s.appendChild(p); }
    const ti = document.createElement("input"); ti.type = "time"; ti.value = cur ? `${pad(cur.h)}:${pad(cur.mi)}` : "09:00"; s.appendChild(ti);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Set"; g.onclick = () => { if (ti.value) set(ti.value); };
    s.appendChild(lead);
    row.append(c, g); s.appendChild(row);
    if (!cur) sbtn(s, "Save early alerts only", () => set("", picked()));
    else sbtn(s, "Save early alerts only", () => set(`${pad(cur.h)}:${pad(cur.mi)}`, picked()));
    if (cur || curLeads.length) sbtn(s, "Remove reminder", () => set("", []), "danger");
  });
}

// Time block…: a start time ("^9am") and a length (the task's "~45m" estimate) on the day the task sits on. The desktop board's timeline
// reads the same markers, so a block set here shows there too. A task without an estimate is a 30-minute block, as on the desktop.
function openTimeBlock(n) {
  openSheet((s) => {
    const cur = parseTimeBlock(plain(n.name)), est = parseEst(plain(n.name)), def = est || 30, w = whereIs(n.id), tk = key(today());
    head(s, cur ? "Change time block" : "Time block", shown(n.name));
    const where = document.createElement("div"); where.className = "sub";
    where.textContent = w && w.day && ISO_DAY.test(w.day) ? "Blocks this time on " + dayText(w.day) + ". It shows on the board's timeline too."
      : w && w.day ? "This task isn't on a day yet. The block is kept for the day you move it to."
      : "Blocks this time on the day the task sits on. It shows on the board's timeline too.";
    s.appendChild(where);
    let h = 9, mi = 0;
    if (cur) { h = cur.h; mi = cur.mi; }
    else if (w && w.day === tk) { const d = new Date(Date.now() + 30 * 60000); h = d.getHours(); mi = d.getMinutes() < 30 ? 30 : 0; if (!mi) h = (h + 1) % 24; }   // the next half hour that hasn't started yet
    const ti = document.createElement("input"); ti.type = "time"; ti.step = 300; ti.value = `${pad(h)}:${pad(mi)}`; ti.id = "tbStart";
    const lt = document.createElement("label"); lt.className = "sub tbl"; lt.textContent = "Starts at"; lt.htmlFor = "tbStart";
    const len = document.createElement("select"); len.className = "tbsel"; len.id = "tbLen";
    const ll = document.createElement("label"); ll.className = "sub tbl"; ll.textContent = "Length"; ll.htmlFor = "tbLen";
    const steps = []; for (let m = 15; m <= 480; m += 15) steps.push(m); if (!steps.includes(def)) steps.push(def); steps.sort((a, b) => a - b);
    for (const m of steps) { const o = document.createElement("option"); o.value = m; o.textContent = fmtMins(m) + (!est && m === 30 ? " (no estimate)" : ""); len.appendChild(o); }
    len.value = String(def);
    const end = document.createElement("div"); end.className = "sub"; end.style.margin = "6px 0 0";
    const showEnd = () => { const m = /^(\d{1,2}):(\d{2})$/.exec(ti.value); if (!m) { end.textContent = ""; return; } const e = (+m[1] * 60 + +m[2] + Number(len.value)) % 1440; end.textContent = "Ends at " + fmtTime(Math.floor(e / 60), e % 60); };
    ti.oninput = len.onchange = showEnd; showEnd();
    s.append(lt, ti, ll, len, end);
    const save = async (remove) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(ti.value);
      if (!remove && !m) { toast("Pick a start time."); return; }
      closeSheet();
      const old = n.name, mins = Number(len.value);
      const change = (t) => { const x = withMarker(t, TIME_BLOCK_RE, remove ? "" : timeBlockToken(+m[1], +m[2])); return !remove && mins !== def ? withMarker(x, EST_RE, estToken(mins)) : x; };     // the length is the task's estimate; an unchanged one is left as it is
      if (change(old) === old) return;
      try {
        const undo = await markLine(n, change, [TIME_BLOCK_RE, EST_RE]); err(""); draw();
        pushUndo(remove ? "Time block removed" : `Time blocked at ${fmtTime(+m[1], +m[2])} for ${fmtMins(mins)}`, undo);
      } catch (e) { err(e.message); }
    };
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Save"; g.onclick = () => save(false);
    row.append(c, g); s.appendChild(row);
    if (cur) sbtn(s, "Remove time block", () => save(true), "danger");
    if (w && w.day && ISO_DAY.test(w.day) && w.day >= tk) {         // one-tap suggestions: the starts of the free gaps this task fits in
      const fits = gapsFor(w.day, n.id).filter(([gs, ge]) => ge - gs >= def), box = document.createElement("div"), cap = document.createElement("div"); cap.className = "sub"; cap.style.marginTop = "10px";
      cap.textContent = fits.length ? `Suggested starts (a ${fmtMins(def)} block${est ? "" : ", no estimate"}):` : `No free gap of ${fmtMins(def)} in your hours that day.`;
      box.className = "tbchips";
      fits.slice(0, 4).forEach(([gs], i) => { const b = document.createElement("button"); b.type = "button"; if (i === 0) b.className = "first"; b.textContent = fmtTime(Math.floor(gs / 60), gs % 60) + (i === 0 ? " · next free" : ""); b.onclick = () => { ti.value = `${pad(Math.floor(gs / 60))}:${pad(gs % 60)}`; save(false); }; box.appendChild(b); });
      s.insertBefore(cap, where.nextSibling); if (fits.length) s.insertBefore(box, cap.nextSibling);
    }
  });
}

// Repeat…: how often a task comes back. The marker stays in the task's text ("!every week"); the server makes the next copy ahead of time.
function openRepeat(n) {
  openSheet((s) => {
    const cur = parseRepeat(plain(n.name));
    head(s, "Repeat", shown(n.name));
    const PRESETS = [["day", "Every day"], ["weekdays", "Every weekday (Mon–Fri)"], ["week", "Every week"], ["2 weeks", "Every 2 weeks"], ["dows", "Chosen weekdays…"], ["month", "Every month (same date)"], ["month-end", "Every month (last day)"], ["year", "Every year"]];
    const sel = document.createElement("select"); sel.setAttribute("aria-label", "How often");
    const opts = [["", "Does not repeat"], ...PRESETS]; let curKey = "";
    if (cur) { curKey = cur.kind === "dows" ? "dows" : cur.kind === "weekdays" ? "weekdays" : cur.kind === "month-end" ? "month-end" : cur.n === 1 ? cur.kind : cur.kind === "week" && cur.n === 2 ? "2 weeks" : "keep"; if (curKey === "keep") opts.push(["keep", "Keep: every " + cur.n + " " + cur.kind + "s"]); }
    for (const [v, t] of opts) { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); }
    sel.value = curKey; s.appendChild(sel);
    const dayBox = document.createElement("div"); dayBox.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;margin:10px 0";
    const dcs = [1, 2, 3, 4, 5, 6, 0].map((d) => { const l = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.value = d; cb.checked = !!(cur && cur.days && cur.days.includes(d)); l.style.cssText = "display:inline-flex;gap:3px;align-items:center"; l.append(cb, ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]); dayBox.appendChild(l); return cb; });
    s.appendChild(dayBox);
    const endSel = document.createElement("select"); endSel.setAttribute("aria-label", "When it stops");
    for (const [v, t] of [["never", "Never ends"], ["until", "Ends on a date"], ["count", "Ends after a number of times"]]) { const o = document.createElement("option"); o.value = v; o.textContent = t; endSel.appendChild(o); }
    const untilIn = document.createElement("input"); untilIn.type = "date"; untilIn.setAttribute("aria-label", "Last date");
    const countIn = document.createElement("input"); countIn.type = "number"; countIn.min = "2"; countIn.max = "999"; countIn.setAttribute("aria-label", "Times in all, counting this one"); countIn.placeholder = "Times in all";
    if (cur && cur.until) { endSel.value = "until"; untilIn.value = cur.until; } else if (cur && cur.count) { endSel.value = "count"; countIn.value = String(cur.count); } else countIn.value = "5";
    s.append(endSel, untilIn, countIn);
    const sync = () => { dayBox.hidden = sel.value !== "dows"; endSel.hidden = !sel.value; untilIn.hidden = !sel.value || endSel.value !== "until"; countIn.hidden = !sel.value || endSel.value !== "count"; };
    sel.onchange = sync; endSel.onchange = sync; sync();
    const note = document.createElement("div"); note.className = "sub"; note.textContent = "The next one is made ahead of time on the server, counted from the due date."; s.appendChild(note);
    const token = () => {
      let v = sel.value; if (!v) return "";
      if (v === "keep") v = cur.spec;
      else if (v === "dows") { const picked = dcs.filter((c) => c.checked).map((c) => Number(c.value)); if (!picked.length) return null; v = [1, 2, 3, 4, 5, 6, 0].filter((d) => picked.includes(d)).map((d) => DOW3[d]).join(","); }
      let t = "!every " + v;
      if (endSel.value === "until") { if (!/^\d{4}-\d{2}-\d{2}$/.test(untilIn.value)) return null; t += " until " + untilIn.value; }
      else if (endSel.value === "count") { const c = Math.floor(Number(countIn.value)); if (!(c >= 2)) return null; t += " x" + c; }
      return t;
    };
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Save";
    g.onclick = async () => {
      const tok = token();
      if (tok === null) { toast(sel.value === "dows" && !dcs.some((x) => x.checked) ? "Pick at least one weekday." : endSel.value === "until" ? "Pick the last date." : "Enter 2 or more times."); return; }
      closeSheet();
      try {
        const undo = await markLine(n, (t) => withMarker(t, REPEAT_RE, tok || ""), [REPEAT_RE]); err(""); draw();
        pushUndo(tok ? "Repeat: " + repeatLabel(parseRepeat(tok)) : "Repeat removed", async () => { await undo(); draw(); });
        if (tok) {
          try { const res = await fetch("/recurring/run", { method: "POST" }), j = await res.json().catch(() => ({})); if (!res.ok) toast(j.error || "This server can't make repeating tasks yet."); else if (j.made) reloadDays(Object.keys(cache)); }
          catch (e) { toast("Saved, but the server couldn't be reached to make the next copy."); }
        }
      } catch (e) { err(e.message); }
    };
    row.append(c, g); s.appendChild(row);
    if (cur) sbtn(s, "Remove repeat", async () => { sel.value = ""; sync(); g.onclick(); }, "danger");
  });
}

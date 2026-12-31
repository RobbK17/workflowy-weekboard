function openSettings() {
  openSheet((s) => {
    head(s, "Settings", sync ? "Shared with your other devices." : "Saved in this browser.");
    const row = (title, sub, control) => {
      const r = document.createElement("label"); r.className = "srow";
      const t = document.createElement("span"); t.textContent = title;
      if (sub) { const m = document.createElement("small"); m.textContent = sub; t.appendChild(m); }
      r.append(t, control); s.appendChild(r); return r;
    };
    const check = (val, fn) => { const c = document.createElement("input"); c.type = "checkbox"; c.checked = val; c.onchange = () => fn(c.checked); return c; };
    const pick = (opts, val, fn) => { const c = document.createElement("select"); for (const [v, l] of opts) { const o = document.createElement("option"); o.value = v; o.textContent = l; c.appendChild(o); } c.value = val; c.onchange = () => fn(c.value); return c; };
    if (newLook) {                                          // the new look only; kept in this browser, never shared with the other devices
      const seg = document.createElement("div"); seg.className = "sseg tseg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Theme");
      const mark = () => { for (const b of seg.children) b.setAttribute("aria-pressed", String(b.dataset.pick === themePick)); };
      for (const [v, l] of [["light", "Light"], ["dark", "Dark"], ["auto", "Auto"]]) { const b = document.createElement("button"); b.type = "button"; b.dataset.pick = v; b.textContent = l; b.onclick = () => { themeSet(v); mark(); }; seg.append(b); }
      const r = document.createElement("div"), t = document.createElement("span"), m = document.createElement("small"); r.className = "srow"; t.textContent = "Theme"; m.textContent = "Auto follows your phone. Kept on this phone."; t.append(m); r.append(t, seg); s.appendChild(r); mark();
      const c = document.createElement("div"), ct = document.createElement("span"), cm = document.createElement("small"), box = document.createElement("div"); c.className = "srow scolor"; ct.textContent = "Color"; cm.textContent = "Past due, priorities and Done keep their colors. Kept on this phone.";
      box.className = "swatches"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Color"); schemeRow(box); ct.append(cm); c.append(ct, box); s.appendChild(c);
    }
    row("Week length", "How many days to show, and which day the week starts on.", pick([["7", "7 days (Mon–Sun)"], ["7s", "7 days (Sun–Sat)"], ["5", "5 days (Mon–Fri)"]], weekType, (v) => {
      weekType = v; span = v === "5" ? 5 : 7; store.set("m.span", v);
      weekStart = startOf(keyToDate(sel)); draw(); loadWeek();
    }));
    row("Tasks under bullets", "Group: one group per bullet. Flatten: each task on its own. Off: hide them.", pick([["group", "Group"], ["flatten", "Flatten"], ["off", "Off"]], mode, async (v) => {
      mode = v; store.set("m.nested", mode); draw();
      if (mode !== "off") { await loadNest(sel, true); draw(); loadWeek(true); }
    }));
    row("Show completed", "Show ticked tasks.", check(showDone, (v) => { showDone = v; store.set("m.showDone", v ? "1" : "0"); draw(); }));
    const aboveBox = check(prioAbove, (v) => { prioAbove = v; store.set("m.prioAbove", v ? "1" : "0"); draw(); });
    aboveBox.disabled = !prioSort;
    row("Sort by priority", "!p1 first, then !p2, !p3, no priority, then !p4. Off keeps outline order.", check(prioSort, (v) => { prioSort = v; store.set("m.prioSort", v ? "1" : "0"); aboveBox.disabled = !v; draw(); }));
    const ar = document.createElement("label"); ar.className = "srow pinabove";
    const at = document.createElement("span"); at.textContent = "Priority above time blocks";
    const am = document.createElement("small"); am.textContent = "Untimed !p1–!p4 sit above timed tasks. Needs Sort by priority.";
    at.appendChild(am); ar.append(at, aboveBox); s.appendChild(ar);
    row("Hide estimates", "Hides the ⏱ badge. Time blocks still show their length.", check(hideEst, (v) => { hideEst = v; store.set("m.hideEst", v ? "1" : "0"); draw(); }));
    row("Show past due", "Open tasks from the last 14 days.", check(showLate, (v) => { showLate = v; store.set("m.showLate", v ? "1" : "0"); if (!v && view === "late") view = "day"; draw(); if (v) loadWeek(true); }));
    row("Show upcoming", "Tasks in the next 14 days.", check(showSoon, (v) => { showSoon = v; store.set("m.showSoon", v ? "1" : "0"); if (!v && view === "soon") view = "day"; draw(); if (v) loadWeek(true); }));
const th = document.createElement("div"); th.className = "sub"; th.style.margin = "14px 0 0"; th.textContent = "Tabs at the bottom. Kept on this phone."; s.appendChild(th);
    for (const t of [...TABS, ...addonTabs()]) {
      const can = t.available(), c = check(can && !tabsOff.has(t.id), (v) => { if (v) tabsOff.delete(t.id); else tabsOff.add(t.id); store.set("m.tabsOff", JSON.stringify([...tabsOff])); draw(); }); c.disabled = !can;
      const r = row(" " + (t.says || t.label), can ? "" : "Choose it below first.", c); r.classList.add("tabrow"); r.firstChild.prepend(tabIcon(t.icon)); if (!can) r.classList.add("soff"); if (!can) r.style.opacity = ".55";
    }
    const calBox = check(calShow, (v) => { calShow = v; store.set("m.cal", v ? "1" : "0"); draw(); });
    const calRow = row("Show calendar agenda", "Checking the calendar…", calBox), calSub = calRow.querySelector("small");
    let calHrsRow = null;
    { const [ca, cb] = calHours(), hrs = (from, to) => { const o = []; for (let h = from; h <= to; h++) o.push([String(h), calTime(h * 60) + (h === 24 ? " (midnight)" : "")]); return o; };
      const wrap = document.createElement("span"); wrap.style.cssText = "display:flex;align-items:center;gap:6px;flex:none";
      const put = async () => {
        if (+b2.value <= +a2.value) { toast("The end must be after the start."); return; }
        CAL.hours = { from: +a2.value, to: +b2.value }; store.set("m.calFrom", a2.value); store.set("m.calTo", b2.value); draw();
        try { const r = await fetch("/calendar/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hours: CAL.hours }) }); if (!r.ok) throw new Error(); } catch (e) { toast("Kept on this phone only; the server didn't take it."); }
      };
      const a2 = pick(hrs(0, 23), String(ca), put), b2 = pick(hrs(1, 24), String(cb), put);
      wrap.append(a2, " to ", b2);
      calHrsRow = row("Free time counts", "Only these hours count as free.", wrap); }
    const calApply = () => {                                // the calendar is set up on the desktop board; until it is (and the server is 1.6.0), these two rows are switched off
      if (!calRow.isConnected) return;
      const st = CAL.status, off = st === "off" || st === "old";
      calBox.disabled = off; calBox.checked = off ? false : calShow;
      for (const el of calHrsRow.querySelectorAll("select")) el.disabled = off;
      calRow.style.opacity = calHrsRow.style.opacity = off ? ".55" : ""; for (const r of [calRow, calHrsRow]) r.classList.toggle("soff", off);
      calSub.textContent = st === "off" ? "No calendar yet. Add one in Settings → Calendar on the desktop board."
        : st === "old" ? "This server needs board 1.6.0 before it can show a calendar."
        : st === "error" ? "Couldn't check the calendar. Read-only meetings from the desktop board."
        : st === "on" ? "Meetings and free time from the desktop calendar. Read-only." : "Checking the calendar…";
    };
    calApply(); calProbe().then(calApply);
    const ofr = document.createElement("label"); ofr.className = "srow";
    const oft = document.createElement("span"); oft.innerHTML = "Make changes offline<small></small>";
    oft.querySelector("small").textContent = "Keep edits on this phone until they can be sent.";
    const ofc = document.createElement("input"); ofc.type = "checkbox"; ofc.checked = offlineOn;
    ofc.onchange = async () => {
      if (!ofc.checked && offQueue.length) {
        ofc.disabled = true;
        const ok = await flushQueue({ ask: true });
        ofc.disabled = false;
        if (!ok) { ofc.checked = true; return; }
      }
      offlineOn = ofc.checked;
      store.set("m.offline", offlineOn ? "1" : "0");
    };
    ofr.append(oft, ofc); s.appendChild(ofr);
    // Inbox: a WorkFlowy node (an Inbox or quick-capture bullet) whose open tasks you can see and sort into days
    const ir = document.createElement("div"); ir.className = "srow"; ir.style.flexWrap = "wrap";
    const it = document.createElement("span"); it.innerHTML = "Inbox<small></small>"; ir.appendChild(it);
    const msg = document.createElement("div"); msg.className = "sub"; msg.style.flexBasis = "100%"; msg.style.margin = "0";
    if (inbox) {
      it.querySelector("small").textContent = inbox.name;
      msg.textContent = "Id: " + inbox.id.slice(-12) + " (the id in the node's WorkFlowy link)";
      const cp = document.createElement("button"); cp.type = "button"; cp.textContent = "Copy id"; cp.className = "sbtn"; cp.style.cssText = "width:auto;border:1px solid var(--border);border-radius:8px;padding:8px 12px;";
      cp.onclick = async () => { try { await navigator.clipboard.writeText(inbox.id); toast("Full id copied"); } catch (e) { msg.textContent = "Full id: " + inbox.id; } };
      ir.appendChild(cp);
      const rm =document.createElement("button"); rm.type = "button"; rm.textContent = "Remove"; rm.className = "sbtn danger"; rm.style.cssText = "width:auto;border:1px solid var(--border);border-radius:8px;padding:8px 12px;";
      rm.onclick = () => { inbox = null; inboxGone = true; store.set("m.inbox", "null"); if (view === "inbox") view = "day"; closeSheet(); draw(); toast("Inbox removed"); };
      ir.appendChild(rm);
    } else {
      it.querySelector("small").textContent = "The Inbox tab opens this node. Paste a WorkFlowy link.";
      const li = document.createElement("input"); li.type = "text"; li.value = WF_LINK; for (const ev of ["focus", "click", "touchend"]) li.addEventListener(ev, () => setTimeout(() => { if (li.value === WF_LINK) try { li.setSelectionRange(li.value.length, li.value.length); } catch (e) { /* not supported */ } }, 0));  li.placeholder = "Paste a WorkFlowy node link here"; li.style.cssText = "flex-basis:100%;font:inherit;font-size:16px;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);";
      li.setAttribute("autocapitalize", "off"); li.setAttribute("autocorrect", "off");
      const ab = document.createElement("button"); ab.type = "button"; ab.textContent = "Add Inbox"; ab.className = "sbtn"; ab.style.cssText = "flex-basis:100%;text-align:center;color:var(--accent);font-weight:600;";
      ab.onclick = async () => {
        const id0 = parseNodeLink(li.value);
        if (!id0) { msg.textContent = "Paste the node's link (it ends in 12 letters and numbers, like https://workflowy.com/#/<12 characters>) or its id."; return; }
        ab.disabled = true; msg.textContent = id0.length === 12 ? "Looking the node up (the first time this reads your outline, which can take a moment)…" : "Checking…";
        try {
          let id = id0, found = "";
          if (id0.length === 12) { const r = await getJson("/resolve?short=" + id0); id = r.id; found = r.name || ""; }
          const data = await call("GET", `/nodes?parent_id=${id}`);
          if (data === null) throw new Error("WorkFlowy doesn't know that id.");
          if (!found) { try { const one = await call("GET", `/nodes/${id}`); const nd = one && (one.node || one); found = (nd && nd.name) || ""; } catch (e) { /* falls back to Inbox */ } }
          inbox = { id, name: shown(found).replace(/\s+/g, " ").trim().slice(0, 30) || "Inbox" }; store.set("m.inbox", JSON.stringify(inbox));
          closeSheet(); draw(); loadInbox().then(draw).catch(() => {}); toast("Inbox added");
        } catch (e) { msg.textContent = e.message; ab.disabled = false; }
      };
      ir.append(li, ab);
    }
    ir.appendChild(msg); s.appendChild(ir);
    // Notes location: a WorkFlowy node to store notes under
    const nr = document.createElement("div"); nr.className = "srow"; nr.style.flexWrap = "wrap";
    const nt = document.createElement("span"); nt.innerHTML = "Pages<small></small>"; nr.appendChild(nt);
    const nmsg = document.createElement("div"); nmsg.className = "sub"; nmsg.style.flexBasis = "100%"; nmsg.style.margin = "0";
    if (notesLoc) {
      nt.querySelector("small").textContent = notesLoc.name;
      nmsg.textContent = "Id: " + notesLoc.id.slice(-12) + " (pages are stored as children of this node)";
      const ncp = document.createElement("button"); ncp.type = "button"; ncp.textContent = "Copy id"; ncp.className = "sbtn"; ncp.style.cssText = "width:auto;border:1px solid var(--border);border-radius:8px;padding:8px 12px;";
      ncp.onclick = async () => { try { await navigator.clipboard.writeText(notesLoc.id); toast("Full id copied"); } catch (e) { nmsg.textContent = "Full id: " + notesLoc.id; } };
      nr.appendChild(ncp);
      const nrm = document.createElement("button"); nrm.type = "button"; nrm.textContent = "Remove"; nrm.className = "sbtn danger"; nrm.style.cssText = "width:auto;border:1px solid var(--border);border-radius:8px;padding:8px 12px;";
      nrm.onclick = () => { notesLoc = null; notesLocGone = true; store.set("m.notesLoc", "null"); if (view === "notes") view = "day"; closeSheet(); draw(); toast("Pages removed"); };
      nr.appendChild(nrm);
    } else {
      nt.querySelector("small").textContent = "The Pages tab opens this node. Use the same node as the desktop Pages setting.";
      const nli = document.createElement("input"); nli.type = "text"; nli.value = WF_LINK; for (const ev of ["focus", "click", "touchend"]) nli.addEventListener(ev, () => setTimeout(() => { if (nli.value === WF_LINK) try { nli.setSelectionRange(nli.value.length, nli.value.length); } catch (e) { /* not supported */ } }, 0));  nli.placeholder = "Paste a WorkFlowy node link here"; nli.style.cssText = "flex-basis:100%;font:inherit;font-size:16px;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);";
      nli.setAttribute("autocapitalize", "off"); nli.setAttribute("autocorrect", "off");
      const nab = document.createElement("button"); nab.type = "button"; nab.textContent = "Set Pages"; nab.className = "sbtn"; nab.style.cssText = "flex-basis:100%;text-align:center;color:var(--accent);font-weight:600;";
      nab.onclick = async () => {
        const id0 = parseNodeLink(nli.value);
        if (!id0) { nmsg.textContent = "Paste the node's link (it ends in 12 letters and numbers) or its id."; return; }
        nab.disabled = true; nmsg.textContent = id0.length === 12 ? "Looking the node up…" : "Checking…";
        try {
          let id = id0, found = "";
          if (id0.length === 12) { const r = await getJson("/resolve?short=" + id0); id = r.id; found = r.name || ""; }
          const data = await call("GET", `/nodes?parent_id=${id}`);
          if (data === null) throw new Error("WorkFlowy doesn't know that id.");
          if (!found) { try { const one = await call("GET", `/nodes/${id}`); const nd = one && (one.node || one); found = (nd && nd.name) || ""; } catch (e) { /* falls back to Notes */ } }
          notesLoc = { id, name: shown(found).replace(/\s+/g, " ").trim().slice(0, 30) || "Pages" }; store.set("m.notesLoc", JSON.stringify(notesLoc));
          closeSheet(); draw(); loadNotes().catch(() => {}); toast("Pages set");
        } catch (e) { nmsg.textContent = e.message; nab.disabled = false; }
      };
      nr.append(nli, nab);
    }
    nr.appendChild(nmsg); s.appendChild(nr);
    const lr = document.createElement("div"); lr.className = "srow"; lr.style.flexWrap = "wrap";
    const lt = document.createElement("span"); lt.innerHTML = "Checklists<small></small>"; lr.appendChild(lt);
    const lmsg = document.createElement("div"); lmsg.className = "sub"; lmsg.style.flexBasis = "100%"; lmsg.style.margin = "0";
    if (listsLoc) {
      lt.querySelector("small").textContent = listsLoc.name;
      lmsg.textContent = "Id: " + listsLoc.id.slice(-12) + " (checklists are stored as children of this node)";
      const lcp = document.createElement("button"); lcp.type = "button"; lcp.textContent = "Copy id"; lcp.className = "sbtn"; lcp.style.cssText = "width:auto;border:1px solid var(--border);border-radius:8px;padding:8px 12px;";
      lcp.onclick = async () => { try { await navigator.clipboard.writeText(listsLoc.id); toast("Full id copied"); } catch (e) { lmsg.textContent = "Full id: " + listsLoc.id; } };
      lr.appendChild(lcp);
      const lrm = document.createElement("button"); lrm.type = "button"; lrm.textContent = "Remove"; lrm.className = "sbtn danger"; lrm.style.cssText = "width:auto;border:1px solid var(--border);border-radius:8px;padding:8px 12px;";
      lrm.onclick = () => { listsLoc = null; listsLocGone = true; listsCache = []; listsLoaded = false; store.set("m.listsLoc", "null"); if (view === "lists") view = "day"; closeSheet(); draw(); toast("Checklists removed"); };
      lr.appendChild(lrm);
    } else {
      lt.querySelector("small").textContent = "The Checklists tab opens this node. Paste a WorkFlowy link.";
      const lli = document.createElement("input"); lli.type = "text"; lli.value = WF_LINK; for (const ev of ["focus", "click", "touchend"]) lli.addEventListener(ev, () => setTimeout(() => { if (lli.value === WF_LINK) try { lli.setSelectionRange(lli.value.length, lli.value.length); } catch (e) { /* not supported */ } }, 0)); lli.placeholder = "Paste a WorkFlowy node link here"; lli.style.cssText = "flex-basis:100%;font:inherit;font-size:16px;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);";
      lli.setAttribute("autocapitalize", "off"); lli.setAttribute("autocorrect", "off");
      const lab = document.createElement("button"); lab.type = "button"; lab.textContent = "Set Checklists"; lab.className = "sbtn"; lab.style.cssText = "flex-basis:100%;text-align:center;color:var(--accent);font-weight:600;";
      lab.onclick = async () => {
        const id0 = parseNodeLink(lli.value);
        if (!id0) { lmsg.textContent = "Paste the node's link (it ends in 12 letters and numbers) or its id."; return; }
        lab.disabled = true; lmsg.textContent = id0.length === 12 ? "Looking the node up…" : "Checking…";
        try {
          let id = id0, found = "";
          if (id0.length === 12) { const r = await getJson("/resolve?short=" + id0); id = r.id; found = r.name || ""; }
          const data = await call("GET", `/nodes?parent_id=${id}`);
          if (data === null) throw new Error("WorkFlowy doesn't know that id.");
          if (!found) { try { const one = await call("GET", `/nodes/${id}`); const nd = one && (one.node || one); found = (nd && nd.name) || ""; } catch (e) { /* falls back to Checklists */ } }
          listsLoc = { id, name: shown(found).replace(/\s+/g, " ").trim().slice(0, 30) || "Checklists" }; store.set("m.listsLoc", JSON.stringify(listsLoc));
          closeSheet(); draw(); loadLists().catch(() => {}); toast("Checklists set");
        } catch (e) { lmsg.textContent = e.message; lab.disabled = false; }
      };
      lr.append(lli, lab);
    }
    lr.appendChild(lmsg); s.appendChild(lr);
    // Share settings across devices: this switch stays on each device; the choices above are what get shared
    const sr = document.createElement("label"); sr.className = "srow";
    const st = document.createElement("span"); st.innerHTML = "Share settings across devices<small></small>";
    st.querySelector("small").textContent = "Keep these choices on the server so your phones match.";
    const sc = document.createElement("input"); sc.type = "checkbox"; sc.checked = sync;
    sr.append(st, sc); s.appendChild(sr);
    const sm = document.createElement("div"); sm.className = "sub"; sm.style.margin = "0 0 8px"; s.appendChild(sm);
    sr.hidden = true; sm.hidden = true;                      // shown only when the server allows sharing (MOBILE_SYNC is not off)
    fetchShared().then((j) => { if (j && j.enabled) { sr.hidden = false; sm.hidden = false; } });
    sc.onchange = async () => {
      if (!sc.checked) {
        sync = false; store.set("m.sync", "0"); head2();
        rememberFollow(false).catch(() => toast("Sharing is off on this phone. The server could not save that, so a later update may turn it back on."));
        return;
      }
      sm.textContent = "Checking the server…";
      const j = await fetchShared();
      if (!j) { sc.checked = false; sm.textContent = "Couldn't reach the server."; return; }
      if (!j.enabled) { sc.checked = false; sm.textContent = "Sharing is turned off on this server (MOBILE_SYNC=off)."; return; }
      const turnOn = async (useServer) => {
        sync = true; store.set("m.sync", "1");
        if (useServer) {
          applyShared(j.settings); syncAt = j.updated || ""; store.set("m.syncAt", syncAt);
          try { await rememberFollow(true); } catch (e) { toast("These settings are on this phone. The server could not remember the switch."); }
          draw(); loadWeek(true); openSettings();
        }
        else { await pushShared(true); if (fromSheet) openSettings(); else { sm.textContent = "On. This device's settings are now shared."; head2(); } }
      };
      let fromSheet = false;
      if (j.settings) {
        openSheet((p) => {
          head(p, "This phone has different settings", "Settings are already saved for sharing.");
          sbtn(p, "Use the saved settings", () => turnOn(true));
          sbtn(p, "Overwrite the saved settings with this phone", () => { fromSheet = true; turnOn(false); });
          sbtn(p, "Cancel", () => { openSettings(); }, "cancel");
        });
      } else turnOn(false);
    };
    const head2 = () => { const h = s.querySelector(".sub"); if (h) h.textContent = sync ? "Shared with your other devices." : "Saved in this browser."; };
    sbtn(s, "Done", closeSheet, "cancel");
  });
}

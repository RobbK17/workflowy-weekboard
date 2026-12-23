/* Outliner add-on: editing helpers shared by every view.
     wbOutline.edit.text(raw)          -> the words to put in the editor (what you see, without markup)
     wbOutline.edit.shown(raw)         -> the same words for reading (notes, messages): encrypted text shows as 🔒
     wbOutline.edit.name(raw, text)    -> the stored text to save after editing: only the changed words are replaced, so
                                          bold, links and other formatting are kept, and dates stay whole (the board's own applyEdit)
     wbOutline.edit.flat(raw)          -> the words on one line, for a one-line editor: line breaks show as spaces
     wbOutline.edit.retype(raw, text)  -> like name(), for text typed in such an editor: the line breaks you didn't touch
                                          are kept, and text that wasn't changed gives back raw itself
     wbOutline.edit.locked(raw)        -> true for a line with encrypted text, which can't be edited here (the 🔒 would
                                          overwrite the real encrypted text). Edit those in the board's item editor.
     wbOutline.edit.newName(text)      -> stored text for a brand-new line typed as plain words
     wbOutline.edit.todo(text)         -> { text, done, cut } when the text starts with "[ ] " or "[x] " (make it a to-do), else null
     wbOutline.edit.mark(text, was, live) -> the same for every marker: "[ ] " to-do, "1. " numbered, "# " "## " "### " headings, "- " bullet:
                                          { text, done, cut, layout }, else null. A marker the line already had (was) is left alone;
                                          live: while typing, so the marker counts before anything follows it */
(function () {
  "use strict";
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const oneLine = (s) => String(s == null ? "" : s).replace(/[\r\n\u00a0]/g, " ");   // one character for one
  const edit = {
    text(raw) {
      if (typeof visibleText === "function") return visibleText(raw);
      return window.wbOutline.render.plain(raw);
    },
    // stored text with encrypted parts shown as 🔒, tags kept (for drawing a note with its formatting)
    maskRaw(raw) { const t = String(raw == null ? "" : raw); return typeof maskTokens === "function" ? maskTokens(t) : t.replace(/wbenc1\.[A-Za-z0-9_-]{20,}/g, "🔒"); },
    shown(raw) {
      const t = edit.text(raw);
      return typeof maskTokens === "function" ? maskTokens(t) : t.replace(/wbenc1\.[A-Za-z0-9_-]{20,}/g, "🔒");
    },
    name(raw, text) {
      if (typeof applyEdit === "function") return applyEdit(raw, text);
      return esc(text);
    },
    flat(raw) { return oneLine(edit.text(raw)); },
    retype(raw, text) {
      const full = edit.text(raw), was = oneLine(full), now = oneLine(text);      // same length as the text they come from
      if (was === now) return raw;
      let p = 0, s = 0;
      while (p < was.length && p < now.length && was[p] === now[p]) p++;
      while (s < was.length - p && s < now.length - p && was[was.length - 1 - s] === now[now.length - 1 - s]) s++;
      return edit.name(raw, full.slice(0, p) + text.slice(p, text.length - s) + full.slice(full.length - s));
    },
    locked(raw) { return /wbenc1\.[A-Za-z0-9_-]{20,}/.test(String(raw || "")); },
    newName(text) { return esc(text); },
    // "[ ] Buy milk" or "[x] Done thing" (also "- [ ] …") typed at the start of a line: WorkFlowy's way of making it a
    // to-do. Returns { text, done } with the "[ ]" taken off, or null.
    todo(text) {
      const m = /^\s*(?:[-*]\s+)?\[( |x|X)?\](?:\s+|$)/.exec(String(text || ""));
      return m ? { text: String(text).slice(m[0].length), done: /x/i.test(m[1] || ""), cut: m[0].length } : null;
    },
    mark(text, was, live) {
      const t = edit.todo(text); if (t) return { ...t, layout: "todo" };
      const re = /^\s*(\d{1,3}[.)]|#{1,3}|[-*])\s+/, m = re.exec(String(text || "")); if (!m) return null;
      const rest = String(text).slice(m[0].length); if (!rest && !live) return null;
      const old = re.exec(String(was || "")); if (old && old[1] === m[1]) return null;
      return { text: rest, done: false, cut: m[0].length, layout: m[1][0] === "#" ? "h" + m[1].length : /^\d/.test(m[1]) ? "numbered" : "bullets" };
    },
  };
  window.wbOutline = window.wbOutline || {};
  window.wbOutline.edit = edit;
})();

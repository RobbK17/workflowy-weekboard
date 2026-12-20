/* Outliner add-on: editing helpers shared by every view.
     wbOutline.edit.text(raw)          -> the words to put in the editor (what you see, without markup)
     wbOutline.edit.shown(raw)         -> the same words for reading (notes, messages): encrypted text shows as 🔒
     wbOutline.edit.name(raw, text)    -> the stored text to save after editing: only the changed words are replaced, so
                                          bold, links and other formatting are kept (the board's own applyEditCore)
     wbOutline.edit.locked(raw)        -> true for a line with encrypted text, which can't be edited here (the 🔒 would
                                          overwrite the real encrypted text). Edit those in the board's item editor.
     wbOutline.edit.newName(text)      -> stored text for a brand-new line typed as plain words
     wbOutline.edit.todo(text)         -> { text, done, cut } when the text starts with "[ ] " or "[x] " (make it a to-do), else null */
(function () {
  "use strict";
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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
      if (typeof applyEditCore === "function") return applyEditCore(raw, text);
      return esc(text);
    },
    locked(raw) { return /wbenc1\.[A-Za-z0-9_-]{20,}/.test(String(raw || "")); },
    newName(text) { return esc(text); },
    // "[ ] Buy milk" or "[x] Done thing" (also "- [ ] …") typed at the start of a line: WorkFlowy's way of making it a
    // to-do. Returns { text, done } with the "[ ]" taken off, or null.
    todo(text) {
      const m = /^\s*(?:[-*]\s+)?\[( |x|X)?\](?:\s+|$)/.exec(String(text || ""));
      return m ? { text: String(text).slice(m[0].length), done: /x/i.test(m[1] || ""), cut: m[0].length } : null;
    },
  };
  window.wbOutline = window.wbOutline || {};
  window.wbOutline.edit = edit;
})();

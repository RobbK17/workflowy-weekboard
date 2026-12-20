// CodeMirror 6 for Document view's note editor (MIT licence, codemirror.net). Built into one file by build-cm.sh.
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, drawSelection, highlightActiveLine, placeholder, ViewPlugin, Decoration } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { syntaxHighlighting, HighlightStyle, indentOnInput, bracketMatching } from "@codemirror/language";
import { markdown, markdownLanguage, markdownKeymap } from "@codemirror/lang-markdown";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { tags as t } from "@lezer/highlight";

const style = HighlightStyle.define([
  { tag: t.heading1, fontSize: "1.45em", fontWeight: "700" },
  { tag: t.heading2, fontSize: "1.25em", fontWeight: "700" },
  { tag: t.heading3, fontSize: "1.1em", fontWeight: "700" },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: "700" },
  { tag: t.strong, fontWeight: "700" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: t.link, color: "var(--olcm-link, #2563eb)" },
  { tag: t.url, color: "var(--olcm-link, #2563eb)", textDecoration: "underline" },
  { tag: t.monospace, fontFamily: "ui-monospace, Consolas, monospace", background: "var(--olcm-code, rgba(127,127,127,.12))" },
  { tag: t.quote, color: "var(--olcm-muted, #666)", fontStyle: "italic" },
  { tag: [t.processingInstruction, t.meta, t.contentSeparator], color: "var(--olcm-muted, #999)" },
]);

/* WorkFlowy's tags in the text (opts.wfTags): the words inside <span class="colored …"> take that color or highlight
   (the page's olclr-… classes), <u>…</u> is underlined, and the tags themselves (and <time …>) are dimmed. */
const COLOR_OPEN = /<span class="colored((?: (?:c|bc)-[a-z]{2,12})+)">/g;
function wfDecos(view) {
  const text = view.state.doc.toString(), out = [];
  const tag = Decoration.mark({ class: "cm-wftag" });
  let m;
  COLOR_OPEN.lastIndex = 0;
  while ((m = COLOR_OPEN.exec(text))) {
    const a = m.index, b = a + m[0].length, c = text.indexOf("</span>", b);
    out.push(tag.range(a, b));
    if (c < 0) continue;
    if (c > b) out.push(Decoration.mark({ class: "olclr " + m[1].trim().split(/\s+/).map((k) => "olclr-" + k).join(" ") }).range(b, c));
    out.push(tag.range(c, c + 7));
  }
  const U = /<u>/g;
  while ((m = U.exec(text))) {
    const b = m.index + 3, c = text.indexOf("</u>", b);
    out.push(tag.range(m.index, b));
    if (c < 0) continue;
    if (c > b) out.push(Decoration.mark({ class: "cm-wfu" }).range(b, c));
    out.push(tag.range(c, c + 4));
  }
  const T = /<time\b[^>]*>|<\/time>/g;
  while ((m = T.exec(text))) out.push(tag.range(m.index, m.index + m[0].length));
  return Decoration.set(out, true);
}
const wfTags = ViewPlugin.fromClass(class {
  constructor(view) { this.decorations = wfDecos(view); }
  update(u) { if (u.docChanged) this.decorations = wfDecos(u.view); }
}, { decorations: (v) => v.decorations });

/* wbCM.create(parent, text, { onChange(text), keys: [{ key, run }], placeholder, label, singleLine, wfTags })
     -> { get(), set(text), focus(), destroy(), view, sel(), replace(from, to, text, selFrom, selTo) } */
function create(parent, text, opts = {}) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: text || "",
      extensions: [
        history(), drawSelection(), highlightActiveLine(), indentOnInput(), bracketMatching(), highlightSelectionMatches(),
        EditorView.lineWrapping,
        markdown({ base: markdownLanguage, completeHTMLTags: false }),
        syntaxHighlighting(style),
        keymap.of([...(opts.keys || []), ...markdownKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        opts.placeholder ? placeholder(opts.placeholder) : [],
        opts.wfTags ? wfTags : [],
        EditorView.updateListener.of((u) => { if (u.docChanged && opts.onChange) opts.onChange(u.state.doc.toString()); }),
        EditorView.contentAttributes.of({ "aria-label": opts.label || "Note", spellcheck: "true" }),
        // one line only (a WorkFlowy name): typed or pasted line breaks become spaces
        opts.singleLine ? EditorState.transactionFilter.of((tr) => {
          if (!tr.docChanged) return tr;
          let breaks = false;
          tr.changes.iterChanges((fa, ta, fb, tb, ins) => { if (/[\r\n]/.test(ins.toString())) breaks = true; });
          if (!breaks) return tr;
          const changes = [];
          tr.changes.iterChanges((fa, ta, fb, tb, ins) => changes.push({ from: fa, to: ta, insert: ins.toString().replace(/\r?\n/g, " ") }));
          return { changes, scrollIntoView: true };
        }) : [],
      ],
    }),
  });
  return {
    view,
    get: () => view.state.doc.toString(),
    set: (s) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s } }),
    focus: () => { view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } }); },
    destroy: () => view.destroy(),
    sel: () => { const r = view.state.selection.main; return { from: r.from, to: r.to }; },
    replace: (from, to, insert, a, b) => { view.dispatch({ changes: { from, to, insert }, selection: { anchor: a == null ? from + insert.length : a, head: b == null ? (a == null ? from + insert.length : a) : b }, userEvent: "input.format" }); view.focus(); },
  };
}
window.wbCM = { create };

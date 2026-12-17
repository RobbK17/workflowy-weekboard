// CodeMirror 6 for Document view's note editor (MIT licence, codemirror.net). Built into one file by build-cm.sh.
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, drawSelection, highlightActiveLine, placeholder } from "@codemirror/view";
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

/* wbCM.create(parent, text, { onChange(text), keys: [{ key, run }], placeholder }) -> { get(), set(text), focus(), destroy(), view } */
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
        EditorView.updateListener.of((u) => { if (u.docChanged && opts.onChange) opts.onChange(u.state.doc.toString()); }),
        EditorView.contentAttributes.of({ "aria-label": opts.label || "Note", spellcheck: "true" }),
      ],
    }),
  });
  return {
    view,
    get: () => view.state.doc.toString(),
    set: (s) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s } }),
    focus: () => { view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } }); },
    destroy: () => view.destroy(),
  };
}
window.wbCM = { create };

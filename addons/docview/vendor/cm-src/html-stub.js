// Stand-in for @codemirror/lang-html: the note editor shows HTML in notes as plain text (saves ~350 KB).
import { StreamLanguage, LanguageSupport } from "@codemirror/language";
const plain = StreamLanguage.define({ name: "html", token(stream) { stream.skipToEnd(); return null; } });
export function html() { return new LanguageSupport(plain); }
export function htmlCompletionSource() { return null; }

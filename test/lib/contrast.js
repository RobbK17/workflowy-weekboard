"use strict";
// Every visible text whose contrast with what is behind it is under 4.5:1. Runs in the page.
function lowContrast() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1; const cx = cv.getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a.slice(0, 3)), y = lum(b.slice(0, 3)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const behind = (el) => { const up = []; for (let e = el; e; e = e.parentElement) up.unshift(e); let c = [255, 255, 255, 1]; for (const e of up) { const s = getComputedStyle(e), b = rgba(s.backgroundColor); c = over([b[0], b[1], b[2], b[3]], c); } return c; };
  const fade = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  const bad = new Map(); let n = 0;
  const look = (el, text, color) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el), o = fade(el);
    if (!text.trim() || !parseFloat(s.fontSize) || !r.width || !r.height || s.visibility === "hidden" || o < 0.05 || el.closest(":disabled, [aria-disabled=true], .grip")) return;
    if (!rgba(color || s.color)[3]) return;                          // the layer that underlines tags behind a card you can type in
    n++; const bg = behind(el), fg = rgba(color || s.color), got = ratio(over([fg[0], fg[1], fg[2], fg[3] * o], bg), bg);
    if (got < 4.5) bad.set((el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + String(el.className).split(" ").join(".")) + ` "${text.trim().slice(0, 24)}"`, got.toFixed(2));
  };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) if (!t.parentElement.closest("script, style, .ic")) look(t.parentElement, t.data);
  for (const e of document.querySelectorAll(".ic, #cryptBtn")) {      // the line icons: 3:1 is what a sign needs
    const s = getComputedStyle(e, "::before"), r = e.getBoundingClientRect(); if (!r.width || fade(e) < 0.05 || e.closest(":disabled")) continue;
    const bg = behind(e), c = rgba(s.backgroundColor), got = ratio(over([c[0], c[1], c[2], c[3] * fade(e)], bg), bg); if (got < 3) bad.set("icon " + (e.dataset.i || e.id), got.toFixed(2));
  }
  for (const f of document.querySelectorAll("textarea, input:not([type=checkbox], [type=radio])")) if (f.value) look(f, f.value); else look(f, f.placeholder || "", getComputedStyle(f, "::placeholder").color);
  return { n, bad: [...bad].map(([k, v]) => `${v}  ${k}`) };
}
module.exports = { lowContrast };

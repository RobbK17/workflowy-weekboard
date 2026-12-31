#!/usr/bin/env node
/* Tests for the words the Add task box understands ("fri 3pm", "every monday"). The code is web/words.js, checked
   inside each page that includes it: index.html, mobile.html and capture.html. No network, no key:   node test/quickadd.js */
"use strict";
const vm = require("vm"), { assemble } = require("../web/pages.js");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return s.slice(i, j); };
const QA = ["// What a new task's text says about when", "function qaSays(p)"];
const base = new Date(2026, 11, 23), WED = "2026-12-23", MON = "2026-12-21";      // today is Wednesday, Dec 23, 2026
// typed, the box's day, the expected day and text (null: added exactly as typed)
const CASES = [
  ["Call dentist fri", WED, "2026-12-25", "Call dentist"],
  ["Pay rent in 3 days", WED, "2026-12-26", "Pay rent"],
  ["Party Nov 5th", WED, "2027-11-05", "Party"],
  ["Call Bob fri !p1 ~30m", WED, "2026-12-25", "Call Bob !p1 ~30m"],
  ["Submit timesheet fri 3pm !p2 ~15m", MON, "2026-12-25", "Submit timesheet @3pm !p2 ~15m"],
  ["Dentist tomorrow at 9:30am", WED, "2026-12-24", "Dentist @9:30am"],
  ["Dentist 1/5 14:30", WED, "2027-01-05", "Dentist @14:30"],
  ["Dentist fri 3 pm !1h", WED, "2026-12-25", "Dentist @3pm !1h"],
  ["Lunch fri ^12pm", WED, "2026-12-25", "Lunch ^12pm"],
  ["Massage saturday at noon", WED, "2026-12-26", "Massage @12pm"],
  ["Massage sat noon !p2", WED, "2026-12-26", "Massage @12pm !p2"],
  ["Massage at noon saturday", WED, "2026-12-26", "Massage @12pm"],
  ["Massage 12pm on saturday", WED, "2026-12-26", "Massage @12pm"],
  ["Dentist 9:30am tomorrow ~1h", WED, "2026-12-24", "Dentist @9:30am ~1h"],
  ["Yoga every monday at noon", WED, "2026-12-28", "Yoga @12pm !every monday"],
  ["Pay rent 9am 1/1 every month", WED, "2027-01-01", "Pay rent @9am !every month"],
  ["Call 3pm fri @2pm", WED, "2026-12-25", "Call 3pm @2pm"],
  ["3pm fri", WED, "2026-12-25", "3pm"],
  ["Lunch at noon", WED, null],
  ["Walk forenoon", WED, null],
  ["Massage saturday at 3", WED, null],
  ["Gym every monday", MON, "2026-12-28", "Gym !every monday"],
  ["Gym every wed", WED, "2026-12-23", "Gym !every wed"],
  ["Gym every mon, wed and fri 7am ~1h", WED, "2026-12-23", "Gym @7am !every mon,wed,fri ~1h"],
  ["Bins every other tuesday", WED, "2026-12-29", "Bins !every 2 weeks"],
  ["Stand-up every weekday", "2026-12-26", "2026-12-28", "Stand-up !every weekdays"],
  ["Read every day", WED, WED, "Read !every day"],
  ["Read every day", "", WED, "Read !every day"],
  ["Filter every 3 months", "2026-12-30", "2026-12-30", "Filter !every 3 months"],
  ["Pay rent 1/1 every month x12", WED, "2027-01-01", "Pay rent !every month x12"],
  ["Pay rent 1/1 9am every month", WED, "2027-01-01", "Pay rent @9am !every month"],
  ["Gym 7am every monday", WED, "2026-12-28", "Gym @7am !every monday"],
  ["Gym !every monday", WED, "2026-12-28", "Gym !every monday"],
  ["Email every client monday", WED, "2026-12-28", "Email every client"],
  ["Review every 1st monday", WED, null], ["Think about every", WED, null], ["tomorrow", WED, null], ["every monday", WED, null],
  ["Office closes at 3pm", WED, null], ["Room 25:30", WED, null], ["Meet fri 13pm", WED, null], ["Buy milk", WED, null],
];
let bad = 0, n = 0;
const check = (name, ok, got) => { n++; if (!ok) { bad++; console.log("  FAIL " + name + "  got " + got); } };
const code = {};
for (const file of ["index.html", "mobile.html", "capture.html"]) {
  const s = assemble(file).text;
  code[file] = cut(s, QA[0], QA[1]);
  const dow = /const DOW_PAT = .*;/.exec(s)[0], rep = /const REPEAT_RE = .*;/.exec(s)[0];
  const box = vm.createContext({ pad: (x) => String(x).padStart(2, "0") });
  vm.runInContext(`const wf = { mark: true, rep: true };
    const key = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    const addDays = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
    ${dow}\n${rep}\n${cut(s, "const MONTH_NUM =", QA[0])}\n${code[file]}
    this.parse = parseDateWords; this.wf = wf; this.REPEAT_RE = REPEAT_RE;`, box);
  const run = (t, col) => box.parse(t, new Date(base), col);
  for (const [t, col, k, name] of CASES) {
    const r = run(t, col);
    check(`${file}: ${t}`, k === null ? r === null : !!r && r.k === k && r.name === name, JSON.stringify(r));
    if (r && r.rep) check(`${file}: the board knows ${r.rep}`, box.REPEAT_RE.test(r.name), r.name);
  }
  box.wf.rep = false; check(`${file}: repeats off keeps the words`, run("Gym every monday", WED) === null); box.wf.rep = true;
  box.wf.mark = false; check(`${file}: reminders off keeps the time`, run("Gym fri 3pm", WED) === null); check(`${file}: reminders off keeps a time before the day`, run("Gym noon fri", WED).name === "Gym noon");
}
check("all three pages have the same code", code["index.html"] === code["mobile.html"] && code["index.html"].trim() === code["capture.html"].trim(), "different");
console.log(`${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);

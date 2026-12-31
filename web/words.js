/* Words in the Add task box: "Call dentist fri", "Report 11/5", "Gym every monday". The page that includes this has wf, key, addDays,
   DOW_PAT, parseRepeat and repeatLabel. */
const MONTH_NUM = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const WEEKDAY_NUM = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
function nextMonday(base) { return addDays(base, ((8 - base.getDay()) % 7) || 7); }
function realDate(y, m, d) { const x = new Date(y, m - 1, d); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? x : null; }
function upcoming(m, d, base) {       // this year, or next year if that day has already passed
  const a = realDate(base.getFullYear(), m, d);
  if (a && a >= base) return a;
  return realDate(base.getFullYear() + 1, m, d);
}
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE_RULES = [
  [/\s(today)$/i, () => 0],
  [/\s(?:tomorrow|tmrw|tmr)$/i, () => 1],
  [/\sin\s+(\d{1,3})\s+(day|days|week|weeks)$/i, (m, base) => addDays(base, Number(m[1]) * (/^w/i.test(m[2]) ? 7 : 1))],
  [/\snext\s+week$/i, (m, base) => nextMonday(base)],
  [/\s(next\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)$/i, (m, base) => {
    const wd = WEEKDAY_NUM[m[2].toLowerCase()];
    if (m[1]) return addDays(nextMonday(base), (wd + 6) % 7);          // "next fri" = the Friday of next week
    return addDays(base, ((wd - base.getDay() + 7) % 7) || 7);         // "fri" = the next Friday coming up
  }],
  [/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/, (m, base) => {
    const mo = Number(m[1]), d = Number(m[2]);
    if (m[3]) return realDate(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), mo, d);
    return upcoming(mo, d, base);
  }],
  [new RegExp("\\s" + MONTH_RE + "\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?$", "i"), (m, base) => {
    const mo = MONTH_NUM[m[1].toLowerCase()], d = Number(m[2]);
    return m[3] ? realDate(Number(m[3]), mo, d) : upcoming(mo, d, base);
  }],
  [new RegExp("\\s(\\d{1,2})(?:st|nd|rd|th)?\\s+" + MONTH_RE + "(?:,?\\s+(\\d{4}))?$", "i"), (m, base) => {
    const mo = MONTH_NUM[m[2].toLowerCase()], d = Number(m[1]);
    return m[3] ? realDate(Number(m[3]), mo, d) : upcoming(mo, d, base);
  }],
];
// What a new task's text says about when: the last words are read as a day ("fri", "Nov 5"), a day and a time ("fri 3pm" sets a
// reminder, @3pm; so do "3pm fri" and "fri at noon"), or a repeat ("every monday" becomes !every monday, on the first Monday). Tags after them (!p1, ~30m) are kept.
// base: today. col: the day the box belongs to (not a day for the Inbox). Returns { name, k, rep, time }, or null: add it as typed.
// Used by the board, the phone page and /capture (they include this file); test/quickadd.js checks each.
const QA_TAG = /\s+(!p[1-4]|!1[hdw]|~\d[\d.]*(?:h\d*m?|m)|@\d{1,2}(?::\d{2}(?:[ap]m)?|[ap]m)|\^\d{1,2}(?::\d{2})?(?:[ap]m)?)$/i;
const QA_TIME = /(?:\s+at)?\s+(?:(\d{1,2})(?::(\d{2}))?\s?([ap]m)|(\d{1,2}):(\d{2})|(noon))$/i;
const QA_EVERY = new RegExp(`\\s!?every\\s+(other\\s+)?(weekdays?|month-end|(?:\\d{1,3}\\s+)?(?:day|week|month|year)s?|(?:${DOW_PAT})(?:(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+|\\s*&\\s*)(?:${DOW_PAT}))*)((?:\\s+until\\s+\\d{4}-\\d{2}-\\d{2})?(?:\\s+x\\d+)?)$`, "i");
function qaTime(m) {
  if (m[6]) return "@12pm";
  const h = Number(m[1] || m[4]), mi = Number(m[2] || m[5] || 0);
  if (mi > 59 || (m[3] ? h < 1 || h > 12 : h > 23)) return "";
  return "@" + h + (mi || !m[3] ? ":" + String(mi).padStart(2, "0") : "") + (m[3] || "").toLowerCase();
}
function parseDateWords(text, base, col) {
  let body = " " + text.trim(), m;
  const tags = [];
  while ((m = QA_TAG.exec(body))) { tags.unshift(m[1]); body = body.slice(0, m.index); }
  const may = wf.mark !== false && !/\s@\d/.test(body + " " + tags.join(" ")), t = may ? QA_TIME.exec(body) : null, time = t ? qaTime(t) : "";
  const r = (time && parseWhen(body.slice(0, t.index), base, col, time)) || parseWhen(body, base, col, "");
  if (r && may && !r.time) {                              // the time in front of the day: "3pm fri"
    const b = QA_TIME.exec(" " + r.name), at = b ? qaTime(b) : "", rest = at ? (" " + r.name).slice(0, b.index).trim() : "";
    if (rest) { r.name = rest; r.time = at; }              // ("3pm fri" on its own keeps its words: a task needs a name)
  }
  return r && { ...r, name: [r.name, r.time, r.rep, ...tags].filter(Boolean).join(" ") };
}
function parseWhen(body, base, col, time) {
  const m = QA_EVERY.exec(body);
  if (!m) { const d = parseDay(body, base); return d && { ...d, rep: "", time }; }
  let spec = m[2].toLowerCase().replace(/\s*(?:,\s*and|,|&|\band\b)\s*/g, ",").replace(/\s+/g, " ").replace(/^weekday$/, "weekdays"), days = null;
  const first = WEEKDAY_NUM[spec.split(",")[0]];
  if (first !== undefined) days = spec.split(",").map((x) => WEEKDAY_NUM[x]);
  else if (spec === "weekdays") days = [1, 2, 3, 4, 5];
  if (m[1]) {                                             // "every other monday" is every 2 weeks, from a Monday
    if (days && days.length === 1) spec = "2 weeks"; else if (/^(day|week|month|year)$/.test(spec)) spec = "2 " + spec + "s"; else return null;
  }
  let name = body.slice(0, m.index).trim();
  const t = time || wf.mark === false || /(^|\s)@\d/.test(name) ? null : QA_TIME.exec(name), at = t ? qaTime(t) : "";
  if (at) { time = at; name = name.slice(0, t.index).trim(); }              // "7am every monday"
  if (!name || wf.rep === false) return null;            // Repeating tasks are off in Settings: the words stay as they are
  const rep = "!every " + spec + m[3].toLowerCase(), said = parseDay(" " + name, base);
  if (said) return { ...said, rep, time };               // "Pay rent 1/1 every month"
  const own = /^\d{4}-\d{2}-\d{2}$/.test(col || "") ? new Date(col + "T00:00:00") : base;
  let d = days && own < base ? base : own;
  if (days) while (!days.includes(d.getDay())) d = addDays(d, 1);
  return { name, k: key(d), rep, time };
}
function parseDay(t, base) {                              // t starts with a space, so every pattern can ask for a word break
  for (const [re, f] of DATE_RULES) {
    const m = t.match(re);
    if (!m) continue;
    let d = f(m, base);
    if (typeof d === "number") d = addDays(base, d);
    if (!d) continue;
    const name = t.slice(1, m.index).replace(/\s+(on|by|due)$/i, "").trim();
    if (!name) return null;              // "tomorrow" on its own is just a task called tomorrow
    if (/(^|\s)!?every(\s+(other|last|first|second|third|fourth|\d+(st|nd|rd|th)?))?$/i.test(name)) return null;      // "every 1st monday": a repeat the board doesn't know, so nothing is taken out
    return { name, k: key(d) };
  }
  return null;
}
function qaSays(p) {                                      // for the hint: " · repeats every Mon · 🔔 3pm"
  return (p.rep ? " · 🔁 " + repeatLabel(parseRepeat(p.rep)) : "") + (p.time ? " · 🔔 " + p.time.slice(1) : "");
}

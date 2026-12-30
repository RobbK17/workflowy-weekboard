/* Reads a repeat ("!every 2 weeks until 2027-06-01") and says it in words. The server makes the next copy ahead of time.
   Used by the board, the phone page and /capture. */
const DOW_PAT = "mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";
const REPEAT_RE = new RegExp(`(^|\\s)!every\\s+(weekdays|month-end|(?:\\d+\\s*)?(?:day|week|month|year)s?|(?:${DOW_PAT})(?:\\s*,\\s*(?:${DOW_PAT}))*)(?:\\s+until\\s+(\\d{4}-\\d{2}-\\d{2}))?(?:\\s+x(\\d+))?(?=$|[\\s.,;!?)<])`, "i");
const DOW3 = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
function parseRepeat(text) {
  const m = REPEAT_RE.exec(String(text || ""));
  if (!m) return null;
  const spec = m[2].toLowerCase().replace(/\s+/g, " ");
  let kind, nn = 1, days = null;
  if (spec === "weekdays") kind = "weekdays";
  else if (spec === "month-end") kind = "month-end";
  else if (/^(\d+)?\s*(day|week|month|year)s?$/.test(spec)) { const q = /^(\d+)?\s*(day|week|month|year)s?$/.exec(spec); nn = Math.max(1, Number(q[1] || 1)); kind = q[2]; }
  else { kind = "dows"; days = [...new Set(spec.split(/\s*,\s*/).map((d) => DOW3.indexOf(d.slice(0, 3))))].sort((x, y) => x - y); }
  return { kind, n: nn, days, spec: m[2], until: m[3] || null, count: m[4] ? Number(m[4]) : null, token: m[0] };
}
function repeatLabel(r) {
  let t;
  if (r.kind === "weekdays") t = "weekdays";
  else if (r.kind === "month-end") t = "last day of the month";
  else if (r.kind === "dows") t = "every " + r.days.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(", ");
  else if (r.n === 1) t = { day: "daily", week: "weekly", month: "monthly", year: "yearly" }[r.kind];
  else t = `every ${r.n} ${r.kind}s`;
  if (r.until) t += ", until " + r.until;
  if (r.count) t += `, ${r.count} left`;
  return t;
}

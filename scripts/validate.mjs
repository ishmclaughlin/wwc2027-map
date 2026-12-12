// Data checks for data/tournament.json. Run: node scripts/validate.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const d = JSON.parse(readFileSync(join(root, "data/tournament.json"), "utf8"));
const errors = [], warnings = [];
const fail = (m) => errors.push(m);

const venues = new Map(d.venues.map((v) => [v.id, v]));
const teams = new Map(d.teams.map((t) => [t.id, t]));
const ph = new Map(d.placeholders.map((p) => [p.id, p]));
const slotExists = (id) => (teams.has(id) && teams.get(id).status === "qualified") || ph.has(id);
const group = d.matches.filter((m) => m.stage === "group");
const t = (m) => new Date(m.kickoff).getTime();
const H = 3600e3;

if (group.length !== 48) fail(`expected 48 group matches, got ${group.length}`);
if (d.matches.length !== 64) fail(`expected 64 matches in total, got ${d.matches.length}`);
const nos = d.matches.map((m) => m.no).sort((a, b) => a - b);
if (nos.some((n, i) => n !== i + 1)) fail("match numbers are not exactly 1..64");

for (const m of d.matches) {
  if (!venues.has(m.venue)) fail(`match ${m.no}: unknown venue ${m.venue}`);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d-03:00$/.test(m.kickoff)) fail(`match ${m.no}: kickoff not ISO with -03:00`);
  if (m.stage === "group") {
    for (const s of [m.home, m.away]) if (!slotExists(s)) fail(`match ${m.no}: unknown slot ${s}`);
  } else if (!m.homeLabel || !m.awayLabel) fail(`match ${m.no}: knockout match needs homeLabel/awayLabel`);
}

// group structure
const groups = [..."ABCDEFGH"];
for (const g of groups) {
  const gm = group.filter((m) => m.group === g);
  if (gm.length !== 6) fail(`group ${g}: ${gm.length} matches, expected 6`);
  const slots = [...d.teams.filter((x) => x.group === g && x.status === "qualified").map((x) => x.id),
                 ...d.placeholders.filter((p) => p.group === g).map((p) => p.id)];
  if (slots.length !== 4) fail(`group ${g}: ${slots.length} slots, expected 4`);
  for (const s of slots) {
    const sm = gm.filter((m) => m.home === s || m.away === s);
    if (sm.length !== 3) fail(`group ${g}: ${s} plays ${sm.length} times`);
    const opp = new Set(sm.map((m) => (m.home === s ? m.away : m.home)));
    if (opp.size !== 3 || [...opp].some((o) => !slots.includes(o))) fail(`group ${g}: ${s} does not meet each other slot once`);
  }
  const md3 = gm.filter((m) => m.matchday === 3);
  if (md3.length !== 2 || md3[0].kickoff !== md3[1].kickoff) fail(`group ${g}: matchday-3 games not simultaneous`);
}

// rest and venue spacing
const slotIds = [...new Set(group.flatMap((m) => [m.home, m.away]))];
for (const s of slotIds) {
  const sm = group.filter((m) => m.home === s || m.away === s).sort((a, b) => t(a) - t(b));
  for (let i = 1; i < sm.length; i++)
    if (t(sm[i]) - t(sm[i - 1]) < 72 * H) fail(`${s}: matches ${sm[i - 1].no} and ${sm[i].no} under 72h apart`);
}
for (const v of venues.keys()) {
  const vm = d.matches.filter((m) => m.venue === v).sort((a, b) => t(a) - t(b));
  for (let i = 1; i < vm.length; i++)
    if (t(vm[i]) - t(vm[i - 1]) < 3 * H) fail(`${v}: matches ${vm[i - 1].no} and ${vm[i].no} under 3h apart`);
  if (vm.length < 7) {
    const msg = `${v}: hosts ${vm.length} matches, FIFA minimum is 7`;
    d.meta.scheduleVerified ? fail(msg) : warnings.push(msg + " (unverified seed data; see VERIFICATION.md)");
  }
}

// ranks and coordinates (Brazil bbox approx lat -34..6, lng -74..-34)
for (const x of d.teams) if (!Number.isInteger(x.rank) || x.rank < 1) fail(`team ${x.id}: missing rank`);
for (const v of d.venues)
  if (!(v.lat >= -34 && v.lat <= 6 && v.lng >= -74 && v.lng <= -34)) fail(`venue ${v.id}: coordinates outside Brazil`);

// city guide: airports
for (const v of d.venues) {
  if (!Array.isArray(v.airports) || !v.airports.length) { fail(`venue ${v.id}: no airports listed`); continue; }
  for (const a of v.airports) {
    if (!/^[A-Z]{3}$/.test(a.iata || "")) fail(`venue ${v.id}: bad IATA code ${a.iata}`);
    if (!(a.lat >= -34 && a.lat <= 6 && a.lng >= -74 && a.lng <= -34)) fail(`airport ${a.iata}: coordinates outside Brazil`);
    const r = Math.PI / 180, h = Math.sin((a.lat - v.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(v.lat * r) * Math.sin((a.lng - v.lng) * r / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(h));
    if (Math.abs(km - a.distanceKm) > 0.5) fail(`airport ${a.iata}: distanceKm ${a.distanceKm} but computed ${km.toFixed(1)}`);
    if (km > 60) fail(`airport ${a.iata}: ${km.toFixed(0)} km from ${v.id}, implausibly far`);
  }
}

for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("FAIL  " + e);
console.log(errors.length ? `\n${errors.length} check(s) failed` : `\nAll checks passed (${d.matches.length} matches, ${warnings.length} warning(s))`);
process.exit(errors.length ? 1 : 0);

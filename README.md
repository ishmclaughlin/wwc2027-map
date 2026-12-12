# Brazil 2027 Women's World Cup: Group Stage Map (unofficial)

An interactive map of Brazil showing every group-stage match of the FIFA Women's World Cup Brazil 2027, filterable by group, host city, team and date, with a FIFA/Coca-Cola Women's World Ranking tag next to every team.

**Unofficial fan-made schedule map. Not affiliated with or endorsed by FIFA.** Static snapshot as of 12 December 2026 (the day after the Final Draw); it does not auto-update.

## Files

| File | Purpose |
|---|---|
| `index.html`, `styles.css`, `app.js` | The site. Plain static files, no build step. Leaflet 1.9.4 and flag-icons 7.2.3 load from jsDelivr; tiles from OpenStreetMap. |
| `data/tournament.json` | All venues, teams, play-off placeholders and 64 matches. `app.js` has no hard-coded match or team data. |
| `scripts/validate.mjs` | Data checks (Node, no dependencies): `node scripts/validate.mjs` |
| `VERIFICATION.md` | What was checked against FIFA, what was not. |

Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000/.

## Features

- Venue markers show the number of matches under the current filters (grey when zero), with permanent city labels. Clicking opens a venue card (popup on desktop, bottom sheet on mobile).
- Filters (all multi-select; OR within a filter, AND across filters): group, location, team (searchable, includes the six play-off contenders), date.
- Selecting exactly one team draws its group-stage route with numbered stops and straight-line (haversine) distance.
- "Brazil time (BRT)" / "My time" switch; "Show knockout rounds" switch.

## Decisions

- **Schedule not verified against FIFA's PDF.** The PDF could not be downloaded from the build environment (network proxy refused the host; the fetch tool was blocked by robots.txt). The seed data was used unchanged and `meta.scheduleVerified` is `false`; the footer says so. Details in VERIFICATION.md.
- **Salvador has 6 matches in the seed**, below FIFA's stated minimum of 7. Kept as seeded (no authoritative source to decide which Fortaleza round-of-16 match moves); the validator reports it as a warning, not a failure, while the schedule is unverified.
- **Match numbers are provisional**: 1–64 in kick-off order (ties in seed order). FIFA's official numbers may differ.
- **Quarter-final and semi-final pairings** are shown as "pairing TBC" because they come only from the PDF. Bronze final and final reference "Match 61"/"Match 62" (the provisional semi-final numbers).
- **Rankings**: only 13 of 35 ranks could be confirmed (FIFA's December 2026 ranking release); all matched the seed. `meta.rankingVerified` is `false`, and the confirmed team ids are listed in `meta.rankingVerifiedTeams`.
- **Capacities** from Wikipedia, labelled "approx." (FIFA's host-cities page returned no data).
- **Matchday** is derived as each slot's 1st/2nd/3rd group game.
- **Date-chip counts** show matches per day under the other active filters (group, location, team), not under the date filter itself, so you can see what each day would add.
- **Count denominator** is 48 with knockouts off and 64 with knockouts on.
- **Group filter with knockouts on** shows only round-of-16 ties referencing that group (plus a note); **team filter** hides all knockout matches (plus a note).
- **Venue card "Matches hosted"** counts all matches at the venue (group stage and knockouts), regardless of the knockout switch.
- **"My time" day marker** compares the viewer's local calendar date with the Brazil date and shows "+1 day" / "−1 day".
- **Group colours** are the Okabe-Ito palette in order (A orange, B sky blue, C bluish green, D yellow, E blue, F vermillion, G reddish purple, H black); text on each fill is black or white for ≥ 4.5:1 contrast, and chips always show the letter.
- **Groups tab ordering** lists the four slots by draw pot (pot 1 first, play-off slot last).
- **Mobile**: the map stays pinned at the top (45% of the viewport) while the panel scrolls beneath; filters start collapsed.
- No FIFA emblem, logo, mascot, trophy imagery or typeface is used.

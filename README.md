# Brazil 2027 Women's World Cup: Group Stage Map (unofficial)

An interactive map of Brazil showing every group-stage match of the FIFA Women's World Cup Brazil 2027, filterable by group, host city, team and date, with a FIFA/Coca-Cola Women's World Ranking tag next to every team.

**Unofficial fan-made schedule map. Not affiliated with or endorsed by FIFA.** Static snapshot as of 12 December 2026 (the day after the Final Draw); it does not auto-update.

## Files

| File | Purpose |
|---|---|
| `index.html`, `styles.css`, `app.js` | The site. Plain static files, no build step. Leaflet 1.9.4 and flag-icons 7.2.3 load from jsDelivr; basemap tiles from OpenStreetMap (standard style, softened with a CSS filter). |
| `data/tournament.json` | All venues, teams, play-off placeholders and 64 matches. `app.js` has no hard-coded match or team data. |
| `scripts/validate.mjs` | Data checks (Node, no dependencies): `node scripts/validate.mjs` |
| `VERIFICATION.md` | What was checked against FIFA, what was not. |

Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000/.

## Features

- Venue markers show the number of matches under the current filters (grey when zero), with permanent city labels. Clicking opens a venue card (popup on desktop, bottom sheet on mobile).
- Filters (all multi-select; OR within a filter, AND across filters): group, location, team (searchable, includes the six play-off contenders), date.
- Selecting exactly one team draws its group-stage route with numbered stops and straight-line (haversine) distance.
- "Brazil time (BRT)" / "My time" switch; "Show knockout rounds" switch.
- First visit asks "Which team do you follow?" (flag grid, or "Just exploring"). The choice is remembered in this browser and can be changed from the header button.
- A "Next match" card at the top of the panel (your team's next match once picked), with a countdown.
- City guide in every venue card: nearest airports with IATA code and straight-line distance to the stadium.

## Decisions

- **(Superseded 13 Dec 2026: schedule now verified against FIFA's PDF; see VERIFICATION.md.)** **Schedule not verified against FIFA's PDF.** The PDF could not be downloaded from the build environment (network proxy refused the host; the fetch tool was blocked by robots.txt). The seed data was used unchanged and `meta.scheduleVerified` is `false`; the footer says so. Details in VERIFICATION.md.
- **(Superseded: FIFA puts match 26 in Salvador, which now has 7.)** **Salvador had 6 matches in the seed**, below FIFA's stated minimum of 7. Kept as seeded (no authoritative source to decide which Fortaleza round-of-16 match moves); the validator reports it as a warning, not a failure, while the schedule is unverified.
- **(Superseded: FIFA numbers now used.)** **Match numbers were provisional**: 1–64 in kick-off order (ties in seed order). FIFA's official numbers may differ.
- **(Superseded: FIFA pairings now used.)** **Quarter-final and semi-final pairings** were shown as "pairing TBC" because they come only from the PDF. Bronze final and final reference "Match 61"/"Match 62" (the provisional semi-final numbers).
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

### v2 (12 December 2026)

- **Basemap**: OpenStreetMap standard tiles, softened with a CSS filter on the tile layer (`.leaflet-tile-pane` in `styles.css`: lower saturation and contrast). An earlier v2 build used CARTO Voyager tiles, but CARTO now requires an API key and showed "API KEY REQUIRED" watermarks, so it was dropped. No tile provider needing a key is used.
- **Onboarding is one optional step** ("Which team do you follow?"). Picking a team sets the team filter, fits the map to that team's three venues and shows the route. "Just exploring" or closing the dialog skips it. The choice is stored in `localStorage` only (key `wwc27map.team`); nothing is sent anywhere.
- **Next-match card**: the first upcoming match in the current selection (or the picked team's next match), counted down from the viewer's clock. It disappears once all matches are in the past.
- **City guide**: airports with scheduled passenger service only (Belo Horizonte's Pampulha has none, so only Confins is listed; Campinas–Viracopos is left out for São Paulo as it is ~90 km away). Coordinates and IATA codes come from OurAirports open data. Distances are **straight-line** from the airport reference point to the stadium pin, rounded to the nearest km; road distance is longer. `scripts/validate.mjs` recomputes each distance and checks it.
- **Venue markers** now scale slightly with the number of matching matches, and the open venue is outlined in gold.
- **São Paulo's map label sits to the left** of its marker so it does not collide with Rio de Janeiro's at low zoom (presentation setting in `app.js`, not data).
- On mobile the map is now at least 360 px tall (about 45-50% of a phone screen) so all eight venues fit at the minimum zoom of 4.
- **Full schedule per city**: a venue card always lists every match at that venue, group stage and knockouts (round of 16 to final), whatever the knockout switch says; matches outside the current filters are greyed out rather than hidden. A host-city filter also brings in that city's knockout matches (and extends the date strip to 25 July), even with the knockout switch off. Team and group filter rules for knockouts are unchanged.
- **Cache-busting**: `index.html` loads `styles.css?v=N` and `app.js?v=N`, and `app.js` fetches `data/tournament.json?v=N`. GitHub Pages lets browsers cache files for 10 minutes, so bump N on every release.
- **Team vs city filters replace each other** (changed after feedback): picking a host city clears any team filter, and picking a team clears any city filter, because a team plus an unrelated city shows nothing. Group and date filters still combine with AND. Active filters show as removable pills under the match count.
- **"Clear all · show all matches"** clears every filter and also forgets the team remembered from onboarding, so the next visit opens on the whole tournament. The header button picks a team again.
- **Venue cards** have a "Show only <city> in the match list" button that switches the list to that city's full schedule (knockouts included).

### v3 (13 December 2026)

- **Schedule verified against FIFA's PDF (v6, 11 Dec 2026)**; corrections listed in VERIFICATION.md. The PDF stays out of git (`source/*.pdf` in `.gitignore`).
- **Colours inspired by FIFA's printed schedule** (purple, orange and teal), at the project owner's request. No FIFA emblem, logo, mascot, trophy imagery or typeface is used, and the "unofficial" labels stay. Group colours remain the colour-blind-safe Okabe-Ito palette rather than the PDF's pastel group colours, and every group tag still shows its letter.
- **"Schedule grid" view**: a full-screen table of host cities by date, like the printed schedule, with group-coloured group matches and navy knockout matches. Selecting a match closes the grid and shows it on the map. Matches outside the current filters are faded.
- Bronze final and final show "Loser/Winner Match 61 v 62": the PDF names no teams for them, but the bracket implies it.

# Data verification (as of 12 December 2026)

## Sources obtained

| Data | Source attempted | Result |
|---|---|---|
| Match schedule | FIFA PDF `FWWC27_Match_Schedule_11_12_2026.pdf` (digitalhub.fifa.com) | **Not obtained.** No PDF in the working folder. `curl` was refused by the build environment's network proxy (host not allowed, HTTP 403). The web-fetch tool was refused by the site (`robots.txt` disallows it). |
| World ranking (7 Dec 2026) | https://inside.fifa.com/fifa-rankings/world-ranking/women | Attempt 1: page loaded and confirmed the ranking date (7 December 2026), but the table is JavaScript-rendered and returned no rows. |
| | FIFA news release, [Coca-Cola Women's World Ranking, December 2026](https://inside.fifa.com/news/coca-cola-womens-world-ranking-december-2026-england-jamaica) | Attempt 2: **partial confirmation**: 13 of the 35 teams' ranks are stated and all 13 match the seed (see below). |
| Stadium capacity | FIFA host-cities page | Returned only page metadata, no capacities. |
| | [Wikipedia: 2027 FIFA Women's World Cup](https://en.wikipedia.org/wiki/2027_FIFA_Women%27s_World_Cup), Venues section | Capacities taken from here; stored with `capacitySource: "Wikipedia"` and shown as "approx." on the site. |

| Airports (city guide, added in v2) | [OurAirports open data](https://ourairports.com/data/) (`airports.csv`, fetched 12 Dec 2026 from its GitHub mirror) | IATA codes, names and coordinates for GIG, SDU, GRU, CGH, BSB, CNF, FOR, POA, REC, SSA. Distances computed, not sourced. |

Flags in `data/tournament.json`: `meta.scheduleVerified = false`, `meta.rankingVerified = false`.

## Seed values changed

**None.** Without FIFA's PDF there was no authoritative source to correct the seed against, so the seed schedule is published as supplied.

## Values added that were not in the seed

- **Match numbers 1–64** are provisional: assigned in kick-off order (ties in seed order), group stage 1–48, round of 16 49–56, quarter-finals 57–60, semi-finals 61–62, bronze final 63, final 64. `meta.matchNumbersProvisional = true`. FIFA's numbering may differ.
- **Matchday 1/2/3** is derived: a match's matchday is the slot's 1st/2nd/3rd group game.
- **Venue capacities** from Wikipedia (see above). Wikipedia lists São Paulo's stadium as "Arena Corinthians"; FIFA naming per seed ("Arena Itaquera", aka "Neo Química Arena") was kept.

## Rankings confirmed from FIFA's December 2026 release

Spain 1, England 2, Germany 3, USA 4, Netherlands 9, Sweden 10, Denmark 11, Republic of Ireland 17, Jamaica 35, Haiti 45, South Africa 49, Ghana 55, Malawi 99. All equal the seed.

## Left unverified

1. **Every kick-off time** except the opener (Brazil v New Zealand, 24 June, 16:00 BRT, confirmed by FIFA release per the brief). Seed times were converted from US Eastern (+1 h).
2. **Sweden v Republic of Ireland, Salvador**: kept on **29 June** (seed). FIFA's August schedule version had this slot on 28 June; not resolved.
3. **Host-city minimum**: the seed gives Salvador **6** matches (Fortaleza 9). FIFA states every host city stages at least 7, so one of the two Fortaleza round-of-16 matches (10 July 20:00 or 13 July 14:00) is probably in Salvador. Left as in the seed; `scripts/validate.mjs` reports this as a warning while `scheduleVerified` is false.
4. **Team order** within each fixture (taken from the seed, not FIFA).
5. **Match numbers** (provisional, see above) and **quarter-final / semi-final pairings** (shown as "Round-of-16 winner (pairing TBC)" / "Quarter-final winner (pairing TBC)").
6. **Stadium names** as FIFA prints them in the PDF (seed names used).
7. **Rankings** of the 22 teams not named in FIFA's release: Brazil, New Zealand, Korea DPR, Austria, El Salvador, Morocco, Colombia, Australia, Argentina, Canada, China PR, Italy, Venezuela, Korea Republic, Norway, France, Iceland, Cameroon, Japan, Mexico, Algeria, Philippines.
8. **Capacities** are Wikipedia figures, not FIFA's tournament capacities.

## To complete verification later

Drop `FWWC27_Match_Schedule.pdf` into `source/`, check each match against it, edit `data/tournament.json`, set `meta.scheduleVerified` to `true`, and run `node scripts/validate.mjs` (with `scheduleVerified: true` the 7-match minimum becomes a hard failure).

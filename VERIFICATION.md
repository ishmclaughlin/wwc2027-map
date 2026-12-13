# Data verification

## Schedule: verified against FIFA's PDF (13 December 2026)

Source: **FIFA match schedule PDF, version 6, dated 11 December 2026** (`fwwc2027_match schedule_v6_11122026_EN.pdf`, created 11 Dec 2026 21:02 UTC), supplied by the project owner because the build environment could not download it. Kept locally as `source/FWWC27_Match_Schedule.pdf`, which `.gitignore` keeps out of the repository.

Method: the PDF's city-by-date grid was read with `pdftotext -bbox`; each match number was mapped to its host-city row and date column, and its kick-off time and teams read from the same cell. All 64 matches were found, then compared field by field with the seed data. `meta.scheduleVerified` is now `true`.

### Confirmed unchanged (FIFA = seed)
- **Every date and local kick-off time** of all 64 matches (the seed's US Eastern +1 h conversion was right throughout).
- **Sweden v Republic of Ireland: 29 June**, 16:00, Salvador (not 28 June).
- Every group-stage venue except match 26 (below), and every knockout venue and time. Both Fortaleza round-of-16 matches (49 and 55) are in Fortaleza.
- Group membership and pots.

### Changed to match FIFA
1. **Match 26, Norway v Haiti/Ghana (2 July, 19:00): venue Recife → Salvador.** This resolves the 7-match minimum: Salvador now has 7 matches and Recife 7 (Fortaleza 9). The seed's guess that a Fortaleza round-of-16 match had moved was wrong.
2. **Match numbers 1–64** replaced the provisional kick-off-order numbers. 30 group matches and 6 knockout matches got a different number (e.g. Korea DPR v play-off A is match 2, Colombia v Denmark match 3; round of 16: 49 = 1A v 2B in Fortaleza, 50 = 1C v 2D in Recife; quarter-finals 57 = Belo Horizonte, 58 = Rio, 59 = Fortaleza, 60 = São Paulo).
3. **Quarter-final and semi-final pairings** (were "TBC"): QF 57 = W49 v W50, 58 = W53 v W54, 59 = W51 v W52, 60 = W55 v W56; SF 61 = W57 v W58 (São Paulo, 20 July), 62 = W59 v W60 (Rio, 21 July). Bronze final (63) and final (64) carry no teams in the PDF; they are shown as losers / winners of 61 and 62.
4. **Team order (first-named team) in 25 matches**:
   - Match 3: team order DEN v COL -> COL v DEN
   - Match 8: team order CHN v CAN -> CAN v CHN
   - Match 10: team order NOR v KOR -> KOR v NOR
   - Match 14: team order MEX v JPN -> JPN v MEX
   - Match 16: team order SWE v IRL -> IRL v SWE
   - Match 17: team order NZL v PO_A -> PO_A v NZL
   - Match 19: team order COL v ENG -> ENG v COL
   - Match 21: team order AUS v ARG -> ARG v AUS
   - Match 23: team order CHN v PO_D -> PO_D v CHN
   - Match 25: team order KOR v GER -> GER v KOR
   - Match 27: team order ISL v JAM -> JAM v ISL
   - Match 29: team order MEX v ALG -> ALG v MEX
   - Match 32: team order IRL v USA -> USA v IRL
   - Match 33: team order PRK v NZL -> NZL v PRK
   - Match 34: team order BRA v PO_A -> PO_A v BRA
   - Match 35: team order COL v MAR -> MAR v COL
   - Match 36: team order ENG v DEN -> DEN v ENG
   - Match 39: team order CAN v PO_D -> PO_D v CAN
   - Match 40: team order ITA v CHN -> CHN v ITA
   - Match 41: team order KOR v PO_E -> PO_E v KOR
   - Match 42: team order GER v NOR -> NOR v GER
   - Match 45: team order NED v MEX -> MEX v NED
   - Match 46: team order JPN v ALG -> ALG v JPN
   - Match 47: team order USA v SWE -> SWE v USA
   - Match 48: team order IRL v PHI -> PHI v IRL
5. **Recife stadium name: "Arena Pernambuco" → "Arena de Pernambuco"** (FIFA's spelling; the old name kept as "also known as").
6. **Korea DPR → "DPR Korea"**, the name FIFA's PDF legend uses.

Matchdays were recomputed from the FIFA dates (unchanged in practice).

## Rankings (7 December 2026)

| Source | Result |
|---|---|
| https://inside.fifa.com/fifa-rankings/world-ranking/women | Confirmed the ranking date; the table loads with JavaScript and returned no rows. |
| [FIFA news release, December 2026 ranking](https://inside.fifa.com/news/coca-cola-womens-world-ranking-december-2026-england-jamaica) | 13 of 35 ranks stated; all match the seed: Spain 1, England 2, Germany 3, USA 4, Netherlands 9, Sweden 10, Denmark 11, Republic of Ireland 17, Jamaica 35, Haiti 45, South Africa 49, Ghana 55, Malawi 99. |

`meta.rankingVerified` stays `false`; the 22 other ranks are from the seed.

## Capacities and airports

- Capacities: FIFA's host-cities page returned no data; figures are from [Wikipedia](https://en.wikipedia.org/wiki/2027_FIFA_Women%27s_World_Cup) (`capacitySource: "Wikipedia"`, shown as "approx.").
- Airports: IATA codes, names and coordinates from [OurAirports open data](https://ourairports.com/data/); straight-line distances are computed.

## Still unverified
- 22 of the 35 world-ranking positions (see above).
- Stadium capacities (Wikipedia, not FIFA).
- FIFA notes that all kick-off times are subject to change.

# 001 – Pregled mesečnih ur: posegi med delom z agentom

- **Orodje in model:** Claude Code (namizna aplikacija), Claude Opus 5.5
- **Začetek:** 2026-12-07

Vsak popravek agenta ali ročni poseg je ena vrstica.

| # | Faza | Kaj je bilo narobe ali je manjkalo | Kdo je popravil | Dopolnjeno v AGENTS.md ali skillu |
|---|---|---|---|---|
| 1 | preverjanje v brskalniku | seštevki so imeli napačno slovnično obliko (»1 ur«, »6,5 ur«), ker je bila za vsa števila uporabljena oblika »ur« iz obstoječe kode; agent je napako opazil, uporabnica je naročila popravek | agent po navodilu uporabnice (`formatHoursLabel`, test za 1, 2, 3, 4, 5, 11, 101 in 6,5 ure) | skill `nova-stran`: pravilo za slovensko obliko samostalnika ob številu |
| 2 | opis PR | opis PR je bil predolg: predloga je imela več razdelkov, kot jih zahteva naloga (potek, razlaga vsakega skilla, podroben opis preverjanja), agent pa jo je še razširil | agent po navodilu uporabnice (skrajšan opis, ključne informacije ohranjene) | skill `specifikacija-funkcionalnosti`: krajša predloga `opis-pr.md` in navodilo, da je opis kratek in kaj je obvezno |

## Uporabljeni skilli in MCP

| Skill ali MCP | Kje in kako |
|---|---|
| `specifikacija-funkcionalnosti` | postopek spec.md → plan.md → tasks.md, mapa `docs/specs/001-mesecne-ure/`, predloge |
| `nova-api-koncna-tocka` | razširitev `GET /api/hours`: vrstni red preverjanja 400 → 403 → model, napake s `code`, mesec kot obdobje UTC, seštevek v modelu |
| `nova-stran` | dopolnitev strani `/ure`: klic backenda z žetonom, 401 → `/login`, stanja nalaganja, napake in praznega seznama, nativni `<select>` z `Label` |
| `pisanje-testov` | backend s `fakePrisma` in `callHandler`, frontend z lažnim `fetch` po URL; oznaka `(SK-x)` v imenu testa |
| MCP `playwright` | preverjanje na http://localhost:5173/ure kot delavec (izbira meseca, seštevki, nov vnos, 403 za tuj `employeeId`) in kot admin (vsi zaposleni, izbran zaposleni, brez obrazca); konzola brez napak; prijavo je opravila uporabnica |

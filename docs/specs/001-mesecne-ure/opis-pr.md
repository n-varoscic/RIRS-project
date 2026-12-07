## Kaj

US-14 Pregled mesečnih ur zaposlenih: na strani `/ure` zaposleni izbere mesec in vidi svoje vnose s seštevki po projektih in skupno, administrator pa ure vseh ali izbranega zaposlenega. Specifikacija, načrt in naloge: `docs/specs/001-mesecne-ure/`.

## Spremembe

- backend: `GET /api/hours` dobi `employeeId` (samo `ADMIN`, ostali 403) in `summary` s seštevki, izračunanimi v modelu; baza ostane nespremenjena
- frontend: `/ure` z izbiro meseca in leta, seštevki in pogledom za admina (izbira zaposlenega, brez obrazca za vnos)
- testi: 19 novih na backendu in 18 na frontendu, vsak z oznako `(SK-x)`

## Agentno programiranje

- **Orodje in model:** Claude Code, Claude Opus 5.5
- **Popravki agenta:** 2 (podrobno v `docs/specs/001-mesecne-ure/opombe.md`)
  1. napačna oblika »1 ur« v seštevkih, popravljeno s `formatHoursLabel`
  2. predolg opis PR, skrajšana opis in predloga
- **Dopolnjeno v skillih:** `nova-stran` (slovenska oblika samostalnika ob številu), `specifikacija-funkcionalnosti` (krajša predloga opisa PR)
- **Skilli in MCP:** `specifikacija-funkcionalnosti`, `nova-api-koncna-tocka`, `nova-stran`, `pisanje-testov`; `playwright` (stran preverjena kot delavec in admin, prijavo je opravila uporabnica)

## Preverjanje

- [x] lint, testi in build (backend 57 testov, frontend 28)
- [ ] CI zelen
- [x] pregled v aplikaciji (Playwright)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

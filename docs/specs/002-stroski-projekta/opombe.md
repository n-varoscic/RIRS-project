# 002 – Stroški projekta: posegi med delom z agentom

- **Orodje in model:** Claude Code (namizna aplikacija), Claude Opus 5.5
- **Začetek:** 2026-12-09

Vsak popravek agenta ali ročni poseg je ena vrstica.

| # | Faza | Kaj je bilo narobe ali je manjkalo | Kdo je popravil | Dopolnjeno v AGENTS.md ali skillu |
|---|---|---|---|---|
| 1 | spec.md | agent je predlagal, da stroške vidi samo administrator (po zgodbi in `docs/02`); uporabnica je odločila, da jih vidi tudi projektni vodja za projekte, ki jih vodi, samo skupne zneske | uporabnica (odločitev), agent dopolnil SK-6 in vloge | ne (odločitev o obsegu; dopolni se `docs/02`) |

## Uporabljeni skilli in MCP

| Skill ali MCP | Kje in kako |
|---|---|
| `specifikacija-funkcionalnosti` | postopek spec.md → plan.md → tasks.md, mapa `docs/specs/002-stroski-projekta/`, kratek opis PR po predlogi |
| `nova-api-koncna-tocka` | `GET /api/projects/:id/costs`: vrstni red 400 → 403 → model, napake s `code`, izračun v modelu z zaokroževanjem na koncu |
| `nova-stran` | razdelek »Stroški projekta« na `ProjectDetails.tsx`: klic z žetonom, 401 → `/login`, stanji nalaganja in napake, zneski s `sl-SI` |
| `pisanje-testov` | backend s `fakePrisma` in `callHandler`, frontend z lažnim `fetch` po URL; oznaka `(SK-x)` v imenu testa |
| MCP `playwright` | kot admin: Projekt1 350,00 €, Projekt2 355,00 € (ujemata se z neodvisnim seštevkom iz mesečnih evidenc), Projekt3 brez ur 0,00 €; kot vodja: stroški svojega projekta; konzola brez napak; prijavo je opravila uporabnica |

## Kaj

US-08 Samodejni izračun stroškov projekta: na strani podrobnosti projekta razdelek »Stroški projekta« s stroškom dela, materiala in skupnim stroškom. Vidita ga administrator in vodja projekta. Specifikacija, načrt in naloge: `docs/specs/002-stroski-projekta/`.

## Spremembe

- backend: `GET /api/projects/:id/costs`; strošek dela = vsota ur × urna postavka iz vnosov, izračunan v modelu brez napak plavajoče vejice; material 0 (US-07 še ni); delavec in vodja tujega projekta 403; baza ostane nespremenjena
- frontend: razdelek »Stroški projekta« (Delo, Material z opombo, Skupaj) v `ProjectDetails.tsx`
- testi: 14 novih na backendu in 7 na frontendu, vsak z oznako `(SK-x)`
- dokumentacija: pravica vodje v `docs/02`, vrstica za US-08 v `docs/07`

## Agentno programiranje

- **Orodje in model:** Claude Code, Claude Opus 5.5
- **Popravki agenta:** 1 (podrobno v `docs/specs/002-stroski-projekta/opombe.md`)
  1. agent je predlagal, da stroške vidi samo administrator; uporabnica je odločila, da jih vidi tudi vodja za svoje projekte (samo skupni zneski)
- **Dopolnjeno v AGENTS.md ali skillih:** ne (odločitev o obsegu, dopolnjen `docs/02`)
- **Skilli in MCP:** `specifikacija-funkcionalnosti`, `nova-api-koncna-tocka`, `nova-stran`, `pisanje-testov`; `playwright` (stroški preverjeni kot admin in vodja, ujemajo se z neodvisnim seštevkom ur × postavka; prijavo je opravila uporabnica)

## Preverjanje

- [x] lint, testi in build (backend 71 testov, frontend 35)
- [ ] CI zelen
- [x] pregled v aplikaciji (Playwright)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

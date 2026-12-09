# 003 – MCP strežnik: posegi med delom z agentom

- **Orodje in model:** Claude Code (namizna aplikacija), Claude Opus 5.5
- **Začetek:** 2026-12-09

Vsak popravek agenta ali ročni poseg je ena vrstica.

| # | Faza | Kaj je bilo narobe ali je manjkalo | Kdo je popravil | Dopolnjeno v AGENTS.md ali skillu |
|---|---|---|---|---|
| 1 | implementacija | Agent je kodo pisal na `main`, ker veja `feature/mcp-streznik` ni bila preklopljena. Opazil je pred commitom. | agent (`git switch`, datoteke ostale) | ne |
| 2 | preizkus s pravim backendom | `podrobnosti_projekta` je projekt in stroške klicala hkrati, zato je tuj projekt včasih vrnil sporočilo o stroških namesto o projektu. Testi z lažnim backendom tega niso ujeli, ker sta obe poti vrnili isto sporočilo. | agent (zaporedna klica, test z različnima sporočiloma) | ne |
| 3 | preizkus s pravim backendom | Agent je napisal, da agenta projektu dodeli administrator, backend pa dodeljevanje dovoli samo vodji projekta. Agent zato ni mogel vnašati ur. | uporabnica (prijava kot agent in dodelitev) | `mcp-server/README.md` (priprava, korak 2) |
| 4 | po mergu (preverjanje oddaje) | V `mcp-server/README.md` je manjkal primer uporabe z agentom, ki ga naloga zahteva; korenski README v razdelku »Agentno programiranje« ni omenjal strežnika `buildmanager`. Agent je to našel ob primerjavi z navodili naloge. | agent (ločen docs PR) | `mcp-server/README.md`, `README.md` |

## Uporabljeni skilli in MCP

| Skill ali MCP | Kje in kako |
|---|---|
| `specifikacija-funkcionalnosti` | postopek spec.md → plan.md → tasks.md, mapa `docs/specs/003-mcp-streznik/` |
| hook `guard-bash` | blokiral je ukaz agenta, ki je omenjal pot `mcp-server/.env` (preverjanje `.gitignore`); agent ga je pognal brez te poti |
| hook `lint-changed-file` | po vsakem urejanju `.ts` datoteke v `mcp-server/` zagnal eslint |
| `buildmanager` (ta strežnik) | preizkus zgrajenega strežnika prek stdio s pravim backendom: vsa štiri orodja, vir, napake 403/404 in neveljaven vhod; en vnos ur (2 uri, »Agent projekt«, 9. 12. 2026) po potrditvi uporabnice |

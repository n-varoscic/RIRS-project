## Kaj

Lastni MCP strežnik BuildManager: AI agent (npr. Claude Code) z računom projektnega vodje bere projekte in stroške, vnaša ure in pregleduje svojo mesečno evidenco. Strežnik teče lokalno prek stdio in kliče obstoječi REST API, do baze ne dostopa. Specifikacija, načrt in naloge: `docs/specs/003-mcp-streznik/`.

## Spremembe

- `mcp-server/`: TypeScript, uradni SDK v2 (`@modelcontextprotocol/server`) in `zod`
  - orodja `seznam_projektov`, `podrobnosti_projekta`, `pregled_ur` (branje) in `vnesi_ure` (pisanje, validacija pred klicem backenda)
  - vir `buildmanager://podatkovni-model`: tabele iz `schema.prisma` in pravila za ure in stroške
  - prijava z računom agenta iz okoljskih spremenljivk (`mcp-server/.env`, ni v gitu), ena ponovna prijava ob 401, gesla ni v odgovorih ali dnevnikih
- `.mcp.json`: strežnik `buildmanager` (`node mcp-server/dist/index.js`, brez poverilnic)
- CI: lint, build in testi za `mcp-server` v obstoječih poslih; deploy nespremenjen
- testi: 30 z lažnim `fetch` in MCP povezavo v pomnilniku, vsak z oznako `(SK-x)`
- dokumentacija: `mcp-server/README.md`, `.env.example`, dve vrstici v `AGENTS.md`; backend in baza nespremenjena

## Agentno programiranje

- **Orodje in model:** Claude Code, Claude Opus 5.5
- **Popravki agenta:** 3 (podrobno v `docs/specs/003-mcp-streznik/opombe.md`)
  1. agent je pisal na `main` namesto na veji; sam opazil pred commitom
  2. `podrobnosti_projekta` je ob tujem projektu včasih vrnila napako stroškov; odkril preizkus s pravim backendom, ne testi
  3. napačno navodilo, da agenta projektu dodeli administrator (dodeljuje samo vodja); popravila uporabnica, README dopolnjen
- **Dopolnjeno v AGENTS.md ali skillih:** `AGENTS.md` (struktura in MCP strežnik `buildmanager`), `mcp-server/README.md`
- **Skilli in MCP:** `specifikacija-funkcionalnosti`; hook `guard-bash` je blokiral ukaz s potjo do `.env`; `buildmanager` preizkušen prek stdio s pravim backendom (vsa orodja, vir, 403/404, neveljaven vhod, en vnos ur po potrditvi uporabnice)
- **Po predlogu agenta dodano:** orodje `pregled_ur` (SK-8), da agent po vnosu sam preveri evidenco

## Preverjanje

- [x] lint, testi in build (`mcp-server`, 30 testov)
- [x] preizkus s pravim backendom (2 uri na »Agent projekt« → pregled 2 uri, strošek dela 36 €)
- [x] nova seja Claude Code vidi orodja `buildmanager` in jih pokliče (»Agent projekt«, 36 €)
- [ ] CI zelen

🤖 Generated with [Claude Code](https://claude.com/claude-code)

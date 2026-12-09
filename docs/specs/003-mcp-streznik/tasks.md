# 003 – MCP strežnik: naloge

Izhajajo iz [plan.md](plan.md). Po vsaki opravljeni nalogi jo odkljukaj.

## Priprava

- [x] **T1** – `package.json`, `tsconfig.json`, `eslint.config.js` in `npm install` odvisnosti iz spec; API SDK v2 preveriti v tipih paketa in ob razlikah popraviti plan (`mcp-server/`)

## Strežnik

- [x] **T2** – branje `mcp-server/.env` in spremenljivk (`mcp-server/src/config.ts`) – SK-5
- [x] **T3** – `BackendClient`: prijava, žeton v pomnilniku, ena ponovna prijava ob 401, `BackendError`, nedosegljiv backend (`mcp-server/src/backendClient.ts`) – SK-5, SK-6
- [x] **T4** – orodja `seznam_projektov`, `podrobnosti_projekta`, `vnesi_ure`, `pregled_ur` z zod shemami (`mcp-server/src/tools.ts`) – SK-1, SK-2, SK-3, SK-8
- [x] **T5** – vir `buildmanager://podatkovni-model` iz pravil in `schema.prisma` (`mcp-server/src/dataModel.ts`) – SK-4
- [x] **T6** – `McpServer`, registracija orodij in vira, stdio, dnevnik samo na `stderr` (`mcp-server/src/index.ts`) – SK-7
- [x] **T7** – testi po tabeli v plan.md (`mcp-server/tests/`) – SK-1 do SK-6, SK-8
- [x] **T8** – `npm run lint`, `npm test` in `npm run build` v `mcp-server`

## Povezava in dokumentacija

- [x] **T9** – `mcp-server/.env.example` in `mcp-server/README.md` (račun agenta, `.env`, build, orodja)
- [x] **T10** – vnos `buildmanager` v `.mcp.json`, dve vrstici v `AGENTS.md`, koraki za `mcp-server` v `.github/workflows/ci-cd.yml`

## Zaključek

- [x] **T11** – preizkus s pravim backendom (uporabnica pripravi račun agenta, projekt z agentom kot vodjo in `mcp-server/.env`): `tools/list`, `seznam_projektov`, `podrobnosti_projekta`, `pregled_ur`; `vnesi_ure` samo s potrditvijo uporabnice – SK-1 do SK-5, SK-8
- [x] **T12** – nova seja Claude Code vidi štiri orodja in vir (SK-7)
- [x] **T13** – kratek opis PR v `opis-pr.md` po predlogi

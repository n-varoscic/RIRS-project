# 003 – MCP strežnik: tehnični načrt

- **Specifikacija:** [spec.md](spec.md)
- **Status:** pregledano (2026-12-09)

## Pregled rešitve

- Nova aplikacija `mcp-server/` (TypeScript, ES moduli, Node 22.22+), ki teče lokalno prek stdio. Zažene jo Claude Code po vnosu v `.mcp.json`.
- Uradni SDK v2: `@modelcontextprotocol/server` (strežnik, orodja, vir, stdio transport) in `zod` za vhodne sheme orodij.
- `BackendClient` kliče obstoječi REST API z `fetch`: prijava z `POST /api/auth/login`, žeton v glavi `Authorization: Bearer …`, ob 401 ena ponovna prijava. Strežnik ne uporablja Prisme in ne bere baze (SK-6).
- Logika orodij je v navadnih funkcijah (brez MCP), da se jih da testirati z lažnim `fetch`. `index.ts` jih samo registrira v strežnik.

## Podatkovni model

- Strežnik baze ne bere. Za vir `buildmanager://podatkovni-model` prebere datoteko `backend/prisma/schema.prisma`.
- Sprememba sheme ali backenda: **ne**.

## Uporabljene končne točke backenda

| Orodje | Klic | Kaj vrne backend za `PROJECT_MANAGER` |
|---|---|---|
| prijava | `POST /api/auth/login` `{ email, password }` | `accessToken`, `expiresAt`, `user` |
| `seznam_projektov` | `GET /api/projects` in `GET /api/projects/assigned` | projekti, ki jih vodi; projekti, na katere je dodeljen |
| `podrobnosti_projekta` | `GET /api/projects/:id` in `GET /api/projects/:id/costs` | projekt in stroški (403 za tuj projekt, 404 za neobstoječ) |
| `vnesi_ure` | `POST /api/hours` `{ idProjekt, datum, steviloUr }` | shranjen vnos (403, če agent ni dodeljen) |
| `pregled_ur` | `GET /api/hours?month=LLLL-MM` | vnosi agenta v mesecu in `summary` (US-14) |

## MCP vmesnik

Imena orodij in polj so slovenska, kot v API. Opisi orodij so slovenski, ker jih bere agent.

### Orodje `seznam_projektov`

- **Vhod:** brez
- **Izhod (JSON besedilo):**

```json
{
  "projekti": [
    {
      "id_Projekt": 4,
      "naziv": "Projekt Agent",
      "stranka": "Stranka1",
      "status": "V_TEKU",
      "datumZakljucka": "2026-12-31",
      "dogovorjenaCena": 1000,
      "lahkoVnasaUre": true
    }
  ]
}
```

`lahkoVnasaUre` je `true`, če je projekt tudi v odgovoru `/api/projects/assigned`.

### Orodje `podrobnosti_projekta`

- **Vhod:** `{ idProjekt: celo število > 0 }`
- **Izhod:** `{ "projekt": { …kot GET /api/projects/:id… }, "stroski": { "stroskiDela", "stroskiMateriala", "skupniStroski" } }`

### Orodje `vnesi_ure`

- **Vhod (zod):** `idProjekt` celo število > 0, `datum` niz `LLLL-MM-DD`, ki je veljaven datum, `steviloUr` število > 0 in ≤ 24
- **Izhod:** `{ "vnos": { …kot hour iz POST /api/hours… } }`
- Neveljaven vhod zavrne zod, preden se backend pokliče. Dodelitev in vse ostalo preveri backend.

### Orodje `pregled_ur`

- **Vhod (zod):** `mesec` neobvezen niz `LLLL-MM` z mesecem 01–12; brez njega tekoči mesec po lokalnem času
- **Izhod:** `{ "mesec": "2026-12", "vnosi": [ { "datum", "projekt", "steviloUr" } ], "sestevki": { "projekti": [...], "skupajUr": 7 } }` iz `hours` in `summary`; urne postavke se ne vračajo, ker jih za pregled ur agent ne potrebuje
- Seštevke izračuna backend, strežnik jih samo prenese.

### Vir `buildmanager://podatkovni-model`

- `text/markdown`: kratka pravila (tabele `Zaposleni`, `Stranka`, `Projekt`, `Dodelitev`, `Ure`; ure > 0 in ≤ 24 na vnos; urna postavka se shrani pri vnosu; strošek dela = vsota ur × urna postavka; materiala v bazi še ni), nato vsebina `schema.prisma` v bloku kode.

### Napake

- Napaka backenda postane odgovor orodja z `isError: true` in besedilom `"<status> <code>: <message>"`, npr. `403 PROJECT_NOT_ASSIGNED: Ure lahko vpišete samo za projekt, na katerega ste dodeljeni.`
- Backend ne teče: »Backend BuildManager ni dosegljiv na <naslov>.«
- Manjkajoče spremenljivke: »Nastavite BUILDMANAGER_EMAIL in BUILDMANAGER_PASSWORD (glej mcp-server/README.md).«
- Sporočila napak in dnevniki nikoli ne vsebujejo gesla ali žetona. Dnevnik gre samo na `stderr`, ker je `stdout` rezerviran za protokol MCP.

## Prijava in poverilnice

| Spremenljivka | Obvezna | Pomen |
|---|---|---|
| `BUILDMANAGER_EMAIL` | da | e-pošta računa agenta |
| `BUILDMANAGER_PASSWORD` | da | geslo računa agenta |
| `BUILDMANAGER_API_URL` | ne | naslov backenda, privzeto `http://localhost:3000` |

- Ob zagonu strežnik z `process.loadEnvFile()` prebere `mcp-server/.env`, če obstaja (pot glede na datoteko strežnika, ne glede na mapo zagona). Spremenljivke iz okolja imajo prednost. Paket `dotenv` ni potreben.
- Žeton se hrani samo v pomnilniku. Pred zahtevkom se strežnik prijavi, če žetona ni ali je `expiresAt` potekel; ob 401 se enkrat ponovno prijavi in zahtevek ponovi.

## Spremembe po datotekah

| Datoteka | Sprememba |
|---|---|
| `mcp-server/package.json` | `type: module`, skripte `build` (`tsc`), `lint`, `test`, `test:coverage`; odvisnosti iz spec |
| `mcp-server/tsconfig.json`, `eslint.config.js` | po vzoru backenda, `types: ["node"]` (zahteva SDK v2 pri TypeScript 6) |
| `mcp-server/src/config.ts` | branje `.env` in spremenljivk |
| `mcp-server/src/backendClient.ts` | `BackendClient` (prijava, ponovna prijava, `BackendError` s `status`, `code`, `message`) |
| `mcp-server/src/tools.ts` | `listProjects`, `getProjectDetails`, `addHours`, `getMonthlyHours` in zod sheme vhodov |
| `mcp-server/src/dataModel.ts` | besedilo vira iz pravil in `schema.prisma` |
| `mcp-server/src/server.ts` | `createServer`: `McpServer`, registracija štirih orodij in vira, pretvorba napak v `isError` |
| `mcp-server/src/index.ts` | branje nastavitev in zagon prek `serveStdio` (SDK v2) |
| `mcp-server/tests/*.test.ts` | testi z lažnim `fetch` |
| `mcp-server/.env.example` | imena spremenljivk brez vrednosti |
| `mcp-server/README.md` | priprava računa agenta, `.env`, build, vnos v `.mcp.json`, orodja |
| `.mcp.json` | `"buildmanager": { "command": "node", "args": ["mcp-server/dist/index.js"] }` (brez poverilnic) |
| `.github/workflows/ci-cd.yml` | v poslih `lint`, `build` in `test` še `npm ci` in ukaz za `mcp-server` |
| `AGENTS.md` | vrstica `mcp-server/` v »Struktura« in `buildmanager` v »MCP strežniki« |

## Testi

`mcp-server/tests/` z Vitest, lažnim `fetch` (`vi.stubGlobal`) in brez pravega backenda:

| SK | Test |
|---|---|
| SK-1 | seznam vrne vodene projekte z `lahkoVnasaUre` glede na dodeljene |
| SK-2 | podrobnosti združijo projekt in stroške |
| SK-2 | 403 in 404 backenda postaneta napaka orodja s sporočilom backenda |
| SK-3 | veljaven vnos pošlje `POST /api/hours` s pravim telesom in vrne vnos |
| SK-3 | neveljaven id, datum (`2026-02-30`, `30.11.2026`) in ure (0, 25) zavrne shema, `fetch` se ne kliče |
| SK-3 | `PROJECT_NOT_ASSIGNED` backenda se vrne kot napaka orodja |
| SK-4 | vir vsebuje pravila in model `Ure` iz `schema.prisma` |
| SK-5 | prva zahteva se prijavi, druga uporabi isti žeton |
| SK-5 | ob 401 se enkrat ponovno prijavi in ponovi zahtevek, ob drugem 401 vrne napako |
| SK-5 | brez spremenljivk vrne navodilo; napaka prijave ne vsebuje gesla |
| SK-6 | vsi klici gredo na `BUILDMANAGER_API_URL`, drugih naslovov ni |
| SK-7 | ročno: nova seja Claude Code vidi orodja in vir (opomba v `opombe.md`) |
| SK-8 | pregled pokliče `GET /api/hours?month=` z izbranim mesecem ali tekočim mesecem in vrne vnose in seštevke backenda |
| SK-8 | neveljaven mesec (`2026-13`, `december`) zavrne shema, `fetch` se ne kliče |

Poleg tega preizkus s pravim backendom: zgradim strežnik in ga iz skripte v začasni mapi prek stdio pokličem (`tools/list`, `seznam_projektov`, `podrobnosti_projekta`). `vnesi_ure` s pravim backendom pokličem samo z tvojo potrditvijo, ker shrani vnos v tvojo bazo.

## Tveganja in zavrnjene alternative

- **Zavrnjeno: SDK v1 (`@modelcontextprotocol/sdk`).** V2 je stabilna veja, ki v1 nadomešča. Ker je nova, API preverim v tipih paketa ob namestitvi; če se razlikuje od tega načrta, plan popravim in ti povem.
- **Zavrnjeno: neposreden dostop do baze s Prismo.** Obšel bi pravila na backendu (ADR-0002).
- **Zavrnjeno: žeton namesto gesla v okolju.** Žeton Supabase poteče v približno eni uri.
- **Zavrnjeno: poverilnice v `env` bloku `.mcp.json`.** Datoteka je v gitu.
- **Zavrnjeno: HTTP transport.** Strežnik teče lokalno, stdio ne odpira vrat.
- **Zavrnjeno: `npm start` v `.mcp.json`.** npm izpiše vrstice na `stdout` in pokvari protokol, zato `node mcp-server/dist/index.js`.
- **Tveganje: backend mora teči**, sicer orodja vrnejo napako »ni dosegljiv«.
- **Tveganje: vnosi agenta so pravi podatki** v tvoji bazi, zato je preizkus `vnesi_ure` le s tvojo potrditvijo.

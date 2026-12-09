# MCP strežnik BuildManager

MCP strežnik, prek katerega AI agent (npr. Claude Code) dela z BuildManagerjem kot projektni vodja: bere projekte in stroške, vnaša ure in pregleduje svojo mesečno evidenco. Strežnik teče lokalno prek stdio in kliče isti REST API kot frontend. Do baze ne dostopa, zato veljajo vsa pravila backenda (vloge, dodelitve, validacija).

Specifikacija: [docs/specs/003-mcp-streznik](../docs/specs/003-mcp-streznik/spec.md).

## Orodja in vir

| Ime | Vrsta | Kaj naredi | Klic backenda |
|---|---|---|---|
| `seznam_projektov` | branje | projekti, ki jih agent vodi, in `lahkoVnasaUre` | `GET /api/projects`, `GET /api/projects/assigned` |
| `podrobnosti_projekta` | branje | podatki projekta in stroški | `GET /api/projects/:id`, `GET /api/projects/:id/costs` |
| `vnesi_ure` | pisanje | vnos ur agenta na projekt, na katerega je dodeljen | `POST /api/hours` |
| `pregled_ur` | branje | vnosi in seštevki agenta v mesecu (`LLLL-MM`, privzeto tekoči) | `GET /api/hours?month=` |
| `buildmanager://podatkovni-model` | vir | tabele iz `backend/prisma/schema.prisma` in pravila za ure in stroške | / |

Neveljaven vhod (npr. datum `2026-02-30` ali 25 ur) zavrne strežnik, preden pokliče backend. Napake backenda vrne kot napako orodja v obliki `403 PROJECT_NOT_ASSIGNED: <sporočilo>`.

## Priprava

1. **Račun agenta.** Administrator v »Računi« ustvari zaposlenega (npr. »Agent BuildManager«) z vlogo projektni vodja in si shrani generirano geslo.
2. **Projekt.** Administrator ustvari projekt z agentom kot vodjo. Da lahko agent vnaša ure, mora biti projektu tudi dodeljen, zaposlene pa dodeljuje samo vodja projekta: prijavi se v aplikacijo kot agent, odpri projekt in med dodeljene zaposlene dodaj agenta.
3. **Poverilnice.** Kopiraj `.env.example` v `.env` v tej mapi in vpiši e-pošto in geslo agenta. Datoteka `.env` ni v gitu, poverilnice pa se ne pojavijo v odgovorih orodij ali dnevnikih.
4. **Build.**

   ```bash
   cd mcp-server
   npm ci
   npm run build
   ```

5. **Zagon backenda.** `cd backend && npm run dev` (strežnik kliče `http://localhost:3000`, drug naslov nastaviš z `BUILDMANAGER_API_URL`).
6. **Claude Code.** Strežnik je vpisan v `.mcp.json` v korenu repozitorija kot `buildmanager`. V novi seji Claude Code v mapi repozitorija potrdi strežnik in preveri orodja z `/mcp`.

Vnos v `.mcp.json` zažene `node mcp-server/dist/index.js` neposredno in ne `npm start`, ker npm izpisuje na `stdout`, ki ga uporablja protokol MCP. Iz istega razloga strežnik dnevnik piše samo na `stderr`.

## Primer uporabe z agentom

Pogoji: backend teče, strežnik je zgrajen, v novi seji Claude Code v korenu repozitorija pa je `buildmanager` odobren in povezan (`/mcp`). Podatki v primerih so iz preizkusa s pravim backendom.

**Branje (dva klica orodij):**

> Katere projekte vodiš in koliko so do zdaj stali?

1. `seznam_projektov` (brez argumentov) vrne projekte, ki jih agent vodi:

   ```json
   { "projekti": [ { "id_Projekt": 4, "naziv": "Agent projekt", "stranka": "Stranka1", "status": "NACRTOVAN", "datumZakljucka": "2027-01-31", "dogovorjenaCena": 50000, "lahkoVnasaUre": true } ] }
   ```

2. `podrobnosti_projekta` z `{ "idProjekt": 4 }` vrne projekt in stroške:

   ```json
   { "projekt": { "naziv": "Agent projekt", "lokacija": "Ljubljana", "...": "..." }, "stroski": { "stroskiDela": 36, "stroskiMateriala": 0, "skupniStroski": 36 } }
   ```

Agent odgovori na primer: »Vodim projekt Agent projekt (Stranka1, načrtovan, rok 31. 1. 2027, dogovorjena cena 50.000 €). Do zdaj je stal 36 €, vse za delo, materiala še ni.«

**Pisanje s preverjanjem:**

> Vpiši mi 2 uri na Agent projekt za 9. 12. 2026 in preveri, da je vnos shranjen.

1. `seznam_projektov`: projekt 4 ima `lahkoVnasaUre: true`.
2. Po potrditvi uporabnika `vnesi_ure` z `{ "idProjekt": 4, "datum": "2026-12-09", "steviloUr": 2 }` vrne shranjen vnos (`id_Ure`, `urnaPostavka`, projekt).
3. `pregled_ur` z `{ "mesec": "2026-12" }` pokaže vnos in `skupajUr: 2`.

Če agent ni dodeljen projektu, `vnesi_ure` vrne napako orodja `403 PROJECT_NOT_ASSIGNED: Ure lahko vpišete samo za projekt, na katerega ste dodeljeni.`, neveljaven vhod (npr. `"datum": "2026-02-30"`) pa strežnik zavrne, ne da bi poklical backend.

**Vir:** agent ga prebere sam, ko potrebuje pomen polj, v Claude Code pa ga lahko pripneš tudi ročno z `@buildmanager:buildmanager://podatkovni-model`.

## Prijava

Ob prvem klicu orodja se strežnik prijavi z `POST /api/auth/login`. Žeton hrani samo v pomnilniku, pred potekom se ponovno prijavi, ob odgovoru 401 pa se enkrat ponovno prijavi in zahtevek ponovi. Brez nastavljenih `BUILDMANAGER_EMAIL` in `BUILDMANAGER_PASSWORD` orodja vrnejo navodilo za nastavitev.

## Ukazi

| Namen | Ukaz |
|---|---|
| Namestitev | `npm ci` |
| Build | `npm run build` |
| Lint | `npm run lint` |
| Testi | `npm test` |
| Pokritost | `npm run test:coverage` |

Testi ne potrebujejo backenda, `.env` ali interneta: uporabljajo lažen `fetch` in MCP povezavo v pomnilniku.

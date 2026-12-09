# 003 – MCP strežnik: specifikacija

- **Naloga:** lasten MCP strežnik za BuildManager (naloga 7)
- **Status:** potrjeno (2026-12-09)
- **Veja:** `feature/mcp-streznik`

## Namen

AI agent (npr. Claude Code) naj prek MCP strežnika bere projekte in vnaša delovne ure v BuildManager. Strežnik kliče obstoječi backend API z ločenim računom agenta, zato zanj veljajo ista pravila kot za človeka s to vlogo.

## Vloge in pravice

Strežnik uporablja en račun: račun agenta z vlogo `PROJECT_MANAGER`. Agent lahko naredi samo to, kar lahko naredi projektni vodja v aplikaciji.

| Kaj | Agent lahko | Agent ne more |
|---|---|---|
| projekti | videti projekte, ki jih vodi, njihove podrobnosti in stroške | videti tujih projektov, ustvarjati ali brisati projektov |
| ure | vnašati svoje ure na projekte, na katere je dodeljen, in pregledati svojo mesečno evidenco ur | vnašati ali pregledovati ur drugih zaposlenih, urejati ali brisati vnosov |
| ostalo | | upravljati računov, strank in dodelitev |

## Sprejemni kriteriji

| Oznaka | Kriterij (preverljiv) |
|---|---|
| SK-1 | Orodje `seznam_projektov` vrne projekte, ki jih račun agenta vodi: id, naziv, stranko, status, datum zaključka, dogovorjeno ceno in ali lahko agent na projekt vnaša ure. |
| SK-2 | Orodje `podrobnosti_projekta` za podan id projekta vrne podatke projekta in stroške (US-08). Za tuj ali neobstoječ projekt vrne napako s sporočilom backenda, strežnik pa deluje naprej. |
| SK-3 | Orodje `vnesi_ure` za račun agenta shrani vnos (projekt, datum, število ur) in vrne shranjen vnos. Strežnik pred klicem zavrne neveljaven vhod (id ni celo število > 0, datum ni `LLLL-MM-DD`, ure niso > 0 in ≤ 24). Če agent na projekt ni dodeljen, vrne napako backenda. |
| SK-4 | Vir `buildmanager://podatkovni-model` vrne opis tabel in polj, ki v bazi dejansko obstajajo, ter pravila za ure in stroške. |
| SK-5 | Strežnik se prijavi prek `POST /api/auth/login` s podatki iz okoljskih spremenljivk. Ko seja poteče (401), se enkrat samodejno ponovno prijavi in ponovi zahtevek. Poverilnic ni v kodi, v `.mcp.json`, v odgovorih orodij ali v dnevnikih. Brez nastavljenih spremenljivk orodje vrne jasno napako. |
| SK-6 | Strežnik ne dostopa do baze neposredno, vsa pravila (vloge, dodelitve, validacija) ostanejo na backendu (ADR-0002, ADR-0003). |
| SK-7 | Strežnik je vpisan v `.mcp.json`. V novi seji Claude Code so vidna vsa štiri orodja in vir, agent pa jih lahko pokliče. |
| SK-8 | Orodje `pregled_ur` za izbrani mesec (`LLLL-MM`, privzeto tekoči) vrne vnose ur agenta (datum, projekt, število ur) ter seštevek po projektih in skupno, kot jih izračuna backend (US-14). Neveljaven mesec zavrne strežnik pred klicem backenda. Tako agent po vnosu sam preveri, da je vnos shranjen. |

SK-8 je bil dodan po potrditvi specifikacije, na predlog agenta.

## Ni del te funkcionalnosti

- Urejanje in brisanje projektov, ur, računov, strank in dodelitev
- Orodja za administratorja (vloga `ADMIN`)
- Dostop prek HTTP ali od drugod kot z lokalnega računalnika (strežnik teče prek stdio)
- Namestitev strežnika na Render ali Netlify
- Spremembe backenda in baze

## Omejitve in predpostavke

- Strežnik je v novi mapi `mcp-server/` z lastnim `package.json`, v TypeScriptu, z uradnim MCP SDK za TypeScript.
- Naslov backenda je nastavljiv, privzeto `http://localhost:3000`, zato mora backend teči.
- Pred prvim zagonom so potrebni koraki v aplikaciji, ki jih opravi uporabnica (glej odprta vprašanja): račun agenta, projekt, ki ga agent vodi, in dodelitev agenta na ta projekt.
- Vnosi ur, ki jih naredi agent, so shranjeni na račun agenta, zato jih je v evidenci mogoče ločiti od človeških.

## Odprta vprašanja

| Vprašanje | Predlog agenta | Odgovor |
|---|---|---|
| Kako pripraviti račun agenta? | Ti kot admin v »Računi« ustvariš zaposlenega, npr. »Agent BuildManager«, z vlogo `PROJECT_MANAGER`. Aplikacija prikaže generirano geslo, ki ga vpišeš v okoljske spremenljivke strežnika. Nato ustvariš projekt z agentom kot vodjo, agent pa se doda med člane (to lahko naredim tudi jaz prek orodja ali ti v aplikaciji). Gesla ne vidim in ne vpisujem. | Da. |
| Kje so poverilnice? | V `mcp-server/.env` (ga `.gitignore` že izključuje), ki ga ustvariš sama, z `BUILDMANAGER_EMAIL`, `BUILDMANAGER_PASSWORD` in neobveznim `BUILDMANAGER_API_URL`. Strežnik ga prebere sam ob zagonu. Za navodila dodam `mcp-server/.env.example` brez pravih vrednosti. | Da. |
| Nove odvisnosti in `npm install` v `mcp-server/` | `@modelcontextprotocol/server` 2.x (uradni SDK v2) in `zod`; za razvoj `typescript`, `@types/node`, `vitest`, `eslint`, `typescript-eslint`, `@eslint/js` in `globals` v istih različicah kot backend. | Da, vključno z `npm install` v `mcp-server/`. |
| Datoteke, ki jih po AGENTS.md smem spremeniti samo s tvojo potrditvijo | `.mcp.json` (vnos `buildmanager`), `mcp-server/.env.example`, `.github/workflows/ci-cd.yml` (lint, build in test še za `mcp-server`), `AGENTS.md` (ena vrstica v »Struktura« in ena v »MCP strežniki«). | Da, vse štiri. |
| Iz česa je vir `buildmanager://podatkovni-model`? | Iz `backend/prisma/schema.prisma`, ki ga strežnik prebere ob zahtevi, in kratkih pravil (ure > 0 in ≤ 24, urna postavka se shrani pri vnosu, strošek dela). `docs/03` ni primeren, ker opisuje tudi tabeli za material, ki ju v bazi ni. | Da. |

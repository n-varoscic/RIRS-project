# BuildManager

[![CI/CD](https://github.com/n-varoscic/RIRS-project/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/n-varoscic/RIRS-project/actions/workflows/ci-cd.yml)

- **Aplikacija:** [buildmanager-rirs.netlify.app](https://buildmanager-rirs.netlify.app)
- **Backend API:** [buildmanager-backend.onrender.com/api/health](https://buildmanager-backend.onrender.com/api/health)
- Opis pipelina: [CI/CD](#cicd)
- Delo s kodirnim agentom: [Agentno programiranje](#agentno-programiranje)

BuildManager je interna spletna aplikacija za načrtovanje in spremljanje gradbenih projektov. Omogočala bo upravljanje projektov, zaposlenih in strank, dodeljevanje zaposlenih na projekte ter beleženje delovnih ur in porabljenega materiala.

Na podlagi zbranih podatkov bo aplikacija samodejno izračunala stroške in donosnost projekta, omogočala generiranje računov ter prikaz lokacij projektov na zemljevidu. Dostop do funkcionalnosti bo prilagojen vlogam administratorja, projektnega vodje in delavca.

## Tehnologije

- **Frontend:** React, Vite, TypeScript
- **Backend:** Node.js, Express.js, TypeScript, REST API
- **Podatkovna baza:** Supabase PostgreSQL
- **Avtentikacija:** Supabase Auth
- **Zemljevid:** Google Maps API

Podrobnejša projektna dokumentacija je na voljo v mapi [`docs`](docs/).

## Lokalni razvoj

### Predpogoji

Za lokalni zagon potrebuješ:

- [Node.js](https://nodejs.org/) `22.22+`, `24.15+` ali `26+` (testi z Vitest starejših različic ne podpirajo; CI uporablja `26`),
- npm

Projekt je sestavljen iz dveh ločenih aplikacij:

- `backend` – Express REST API (privzeto na `http://localhost:3000`),
- `BuildManager` – React/Vite frontend (privzeto na `http://localhost:5173`).

### 1. Namestitev odvisnosti

Iz korenske mape projekta namesti odvisnosti za oba dela aplikacije:

```bash
cd backend
npm ci

cd ../BuildManager
npm ci
```

### 2. Nastavitev okoljskih spremenljivk

Ustvari lokalni konfiguracijski datoteki iz priloženih primerov:

```bash
cp backend/.env.example backend/.env
cp BuildManager/.env.example BuildManager/.env
```

V `backend/.env` nato vnesi podatke svojega Supabase projekta:

```dotenv
PORT=3000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
SUPABASE_SECRET_KEY=sb_secret_your-key
DATABASE_URL=postgresql://postgres.project-ref:password@pooler-host:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres:password@db.project-ref.supabase.co:5432/postgres
```

- `DATABASE_URL` je povezava prek Supabase transaction poolerja in jo uporablja aplikacija med delovanjem.
- `DIRECT_URL` je neposredna povezava do baze, ki jo uporabljajo Prisma CLI ukazi.
- Supabase secret ključ sodi samo v backend `.env` in ga ne izpostavljaj v frontendu ali repozitoriju.

Frontend `BuildManager/.env` naj kaže na lokalni backend:

```dotenv
VITE_API_URL=http://localhost:3000
```

Datoteki `.env` sta prezrti z Gitom in ju ne commitaj.

### 3. Priprava podatkovne baze in Prisma odjemalca

Če uporabljaš novo oziroma prazno Supabase bazo, lahko tabele iz [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) vanjo ustvariš neposredno s Prisma ukazom:

```bash
cd backend
npx prisma db push
```

Ukaz prebere `DIRECT_URL` iz `backend/.env` in trenutno Prisma shemo uskladi s povezano Supabase bazo. Pred izvedbo zato preveri, da `DIRECT_URL` res kaže na tvojo razvojno bazo. Na bazi z obstoječimi podatki pozorno preberi prikazane spremembe; ne uporabljaj možnosti `--accept-data-loss` ali `--force-reset`, razen če namerno želiš spremeniti oziroma izbrisati podatke.

`prisma db push` ustvari aplikacijske tabele v PostgreSQL bazi, ne ustvari pa uporabnikov v Supabase Auth. Te moraš dodati ločeno prek Supabase nadzorne plošče oziroma aplikacije.

Po prvi namestitvi oziroma po vsaki spremembi Prisma sheme zaženi:

```bash
cd backend
npm run prisma:generate
```

Projekt trenutno nima migracij; za razvojno bazo se struktura vzpostavi oziroma posodobi z `npx prisma db push`. Za pregled podatkovne baze lahko uporabiš `npm run prisma:studio`.

### 4. Zagon aplikacije

Backend in frontend zaženi v dveh ločenih terminalih iz korenske mape projekta.

Terminal 1 – backend:

```bash
cd backend
npm run dev
```

Delovanje API-ja lahko preveriš na [http://localhost:3000/api/health](http://localhost:3000/api/health). Pričakovani odgovor je `{"status":"OK"}`.

Terminal 2 – frontend:

```bash
cd BuildManager
npm run dev
```

Aplikacijo nato odpri na [http://localhost:5173](http://localhost:5173). Oba razvojna strežnika spremljata spremembe datotek in se med razvojem samodejno osvežujeta.

Za prijavo mora uporabnik obstajati v Supabase Auth, pripadajoči zapis pa mora obstajati tudi v tabeli `Zaposleni`.

### Uporabni ukazi

Backend (v mapi `backend`):

```bash
npm run dev              # razvojni strežnik
npm run build            # generiranje Prisma odjemalca in TypeScript build
npm start                # zagon predhodno zgrajenega backenda
npm run lint             # preverjanje kode z ESLint
npm test                 # testi (Vitest)
npm run test:coverage    # testi s poročilom o pokritosti v mapi coverage/
npx prisma db push       # uskladitev razvojne baze s Prisma shemo
npm run prisma:generate  # generiranje Prisma odjemalca
npm run prisma:pull      # posodobitev sheme iz obstoječe baze
npm run prisma:studio    # grafični pregled podatkov v bazi
```

Frontend (v mapi `BuildManager`):

```bash
npm run dev            # razvojni strežnik
npm run build          # produkcijski build
npm run lint           # preverjanje kode z ESLint
npm run preview        # lokalni predogled produkcijskega builda
npm test               # testi (Vitest)
npm run test:coverage  # testi s poročilom o pokritosti v mapi coverage/
```

### Testi

- Backend (`backend/tests/`): testi controllerjev, modelov in zaščite po vlogah za uporabniške zgodbe US-01–US-06 in US-10; namesto prave baze in Supabase uporabljajo lažna objekta (`tests/fakes.ts`), zato ne potrebujejo `.env` ali interneta
- Frontend (`BuildManager/tests/`): testi strani za prijavo, zaščite strani in menija glede na vlogo; komponente se izrišejo v lažnem brskalniku jsdom, klici na backend so nadomeščeni

## CI/CD

Pipeline je opisan v [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) in teče na GitHub Actions ob vsakem pull requestu v `main` in ob vsakem pushu na `main`. Vsaka sprememba gre najprej skozi preverjanje kode (lint), gradnjo in teste. Ko je sprememba združena v `main`, se zgrajena aplikacija samodejno objavi na Netlify (frontend) in Render (backend).

| Job | Kdaj | Kaj naredi |
|---|---|---|
| `lint` | PR in push | ESLint za backend in frontend; napaka ustavi pipeline |
| `build` | PR in push | build backenda in frontenda; mapi `dist` shrani kot artifacta `backend-dist` in `frontend-dist` |
| `test` | PR in push | testi s pokritostjo za oba dela; poročilo shrani kot artifact `coverage-report` |
| `deploy` | samo push na `main`, ko `lint`, `build` in `test` uspejo | artifacta iz joba `build` objavi brez ponovne gradnje |

Deploy:

- **Frontend** ([Netlify](https://buildmanager-rirs.netlify.app)): vsebina `frontend-dist` se naloži z Netlify CLI
- **Backend** ([Render](https://buildmanager-backend.onrender.com/api/health)): vsebina `backend-dist` se brez ponovnega prevajanja zapakira v Docker sliko ([`backend/Dockerfile`](backend/Dockerfile)), ta se objavi v GitHub Container Registry (`ghcr.io/n-varoscic/buildmanager-backend`), Render pa jo prek deploy hooka prenese in zažene
- Brezplačni Render strežnik po 15 minutah nedejavnosti zaspi, zato prvi zahtevek po premoru traja do ene minute

Nastavitve na GitHubu:

| Kje | Ime | Namen |
|---|---|---|
| Environment `production` (skrivnost) | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | objava na Netlify |
| Environment `production` (skrivnost) | `RENDER_DEPLOY_HOOK_URL` | sprožitev deploya na Render |
| Spremenljivka repozitorija | `VITE_API_URL` | naslov backenda, ki ga Vite ob buildu vpiše v frontend |

- Ključi za Supabase in bazo so nastavljeni samo v Render storitvi, ne v GitHubu
- Veja `main` je zaščitena z rulesetom: spremembe so mogoče samo prek pull requesta, ki ga je mogoče združiti šele, ko so checki `lint`, `build` in `test` uspešni

## Agentno programiranje

Projekt je pripravljen za delo s kodirnim agentom **[Claude Code](https://code.claude.com/docs)** (Anthropic). Agent v repozitoriju najde navodila, kontekst projekta, ponovljive postopke (skille), povratne informacije (lint, testi, hooki) in dostop do zunanjih orodij (MCP).

### Zagon

1. Namesti Claude Code (CLI, namizna aplikacija ali razširitev za VS Code), npr. `npm install -g @anthropic-ai/claude-code`, in se prijavi.
2. Pripravi projekt po navodilih iz [Lokalni razvoj](#lokalni-razvoj) (`npm ci` v obeh mapah, okoljski datoteki).
3. Sejo začni v **korenski mapi repozitorija**, sicer se `CLAUDE.md`, nastavitve, skilli in `.mcp.json` ne naložijo:

```bash
cd RIRS-project
claude
```

4. Ob prvem zagonu Claude Code vpraša, ali zaupaš mapi in projektnima MCP strežnikoma `playwright` in `buildmanager`. Potrdi jih. Stanje MCP preveriš z ukazom `/mcp`. Strežnik `buildmanager` pred tem pripravi po [mcp-server/README.md](mcp-server/README.md) (račun agenta, `npm run build`, poverilnice v okolju).

Za novo funkcionalnost agentu povej, katero uporabniško zgodbo razvijata (npr. »Začniva US-14«). Agent sledi skillu `specifikacija-funkcionalnosti`: `spec.md` → `plan.md` (pregledaš ga ti) → `tasks.md` → implementacija s testi → PR.

### Datoteke za agenta

| Datoteka ali mapa | Namen |
|---|---|
| [`AGENTS.md`](AGENTS.md) | glavna navodila: ukazi, struktura, kdaj brati dokumentacijo, konvencije, obvezen lint in testi, prepovedane spremembe, varnostne omejitve; naloži se v vsaki seji |
| [`CLAUDE.md`](CLAUDE.md) | samo `@AGENTS.md`, da Claude Code naloži skupna navodila |
| [`.claude/settings.json`](.claude/settings.json) | dovoljenja (`allow`, `ask`, `deny`) in hooki |
| [`.claude/hooks/guard-bash.mjs`](.claude/hooks/guard-bash.mjs) | pred vsakim ukazom v terminalu blokira nevarne ukaze (`rm -rf`, `git push --force`, `git reset --hard` …) in dostop do okoljskih datotek s skrivnostmi |
| [`.claude/hooks/lint-changed-file.mjs`](.claude/hooks/lint-changed-file.mjs) | po vsakem urejanju `.ts`/`.tsx` datoteke zažene `eslint --fix` in agentu vrne preostale napake |
| [`.claude/skills/specifikacija-funkcionalnosti/`](.claude/skills/specifikacija-funkcionalnosti/SKILL.md) | specifikacijski tok za novo zgodbo, s predlogami za `spec.md`, `plan.md`, `tasks.md`, beleženje posegov in opis PR |
| [`.claude/skills/nova-api-koncna-tocka/`](.claude/skills/nova-api-koncna-tocka/SKILL.md) | nova končna točka backenda (route → controller → model, validacija, vloge, testi) |
| [`.claude/skills/pisanje-testov/`](.claude/skills/pisanje-testov/SKILL.md) | konvencije testov za backend (lažna baza, `callHandler`) in frontend (jsdom, lažen `fetch`) |
| [`.claude/skills/nova-stran/`](.claude/skills/nova-stran/SKILL.md) | nova stran v frontendu (pot, meni po vlogah, klic backenda, stanja, test) |
| [`.mcp.json`](.mcp.json) | MCP strežnika `playwright` (brskalnik, s katerim agent preveri delovanje strani) in `buildmanager` (lastni strežnik iz `mcp-server/`); brez žetonov in gesel |
| [`mcp-server/`](mcp-server/README.md) | lastni MCP strežnik: agent z računom projektnega vodje prek REST API bere projekte in stroške ter vnaša in pregleduje svoje ure; zagon, orodja, vir in primer uporabe v README |
| [`docs/`](docs/) | uporabniške zgodbe, podatkovni model, ADR-ji in wireframi, ki jih agent bere po navodilih iz `AGENTS.md` |
| `docs/specs/NNN-ime/` | specifikacija, načrt, naloge in zapiski posegov za vsako funkcionalnost, razvito z agentom |

### Varnost

- Agent ne sme brati ali urejati okoljskih datotek s skrivnostmi in zasebnih ključev, ne sme izvajati `rm -rf`, `git push --force`, `git reset --hard`, `git clean -f` in ukazov Prisme, ki brišejo podatke. Omejitve so podvojene v `settings.json` in v hooku `guard-bash.mjs`.
- Za spremembe CI/CD, sheme baze, okoljskih datotek, odvisnosti in nastavitev agenta mora agent vprašati (`ask`).
- Gesla in žetoni niso v repozitoriju. MCP strežniki, ki potrebujejo poverilnice, jih berejo iz okoljskih spremenljivk.
- Osebne nastavitve (`.claude/settings.local.json`) in izhodi Playwright MCP (`.playwright-mcp/`) so v `.gitignore`.

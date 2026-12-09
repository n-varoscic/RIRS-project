# AGENTS.md – navodila za kodirnega agenta

BuildManager je interna spletna aplikacija za gradbene projekte: projekti, zaposleni, stranke, dodelitve na projekte in delovne ure. Repozitorij ima dve ločeni aplikaciji, `backend` (Express REST API) in `BuildManager` (React frontend). Dokumentacija, besedila v vmesniku in sporočila napak so v slovenščini.

## Ukazi

Vsaka aplikacija ima svoj `package.json`, zato ukaze poganjaj v njeni mapi. Potreben je Node.js `22.22+`, `24.15+` ali `26` (CI uporablja 26).

| Namen | backend (`cd backend`) | frontend (`cd BuildManager`) |
|---|---|---|
| Namestitev | `npm ci` | `npm ci` |
| Zagon | `npm run dev` → http://localhost:3000 | `npm run dev` → http://localhost:5173 |
| Lint | `npm run lint` | `npm run lint` |
| Testi | `npm test` | `npm test` |
| En testni file | `npx vitest run tests/hours.test.ts` | `npx vitest run tests/Login.test.tsx` |
| Pokritost | `npm run test:coverage` | `npm run test:coverage` |
| Build | `npm run build` | `npm run build` |

- Testi ne potrebujejo baze, `.env` ali interneta, ker uporabljajo lažno bazo in lažen `fetch`.
- Backend `npm run build` najprej zažene `prisma generate`. Brez `.env` ga zaženi z `DIRECT_URL=postgresql://ci:ci@localhost:5432/ci npm run build`, tako kot CI.
- Zagon (`npm run dev`) potrebuje `.env` s Supabase podatki, ki ga pripravi uporabnik. Delujoč backend na `GET /api/health` vrne `{"status":"OK"}`.

## Struktura

```
backend/
  src/server.ts          Express aplikacija, registracija routerjev pod /api/...
  src/routes/            <vir>Route.ts: poti in middleware za prijavo/vlogo
  src/middleware/        requireEmployee (prijavljen, aktiven), requireAdmin (vloga ADMIN)
  src/controllers/       <vir>Controller.ts: validacija vhoda, HTTP statusi, sporočila
  src/models/            <vir>Model.ts: Prisma poizvedbe, poslovna pravila, serializacija
  src/config/            Prisma in Supabase odjemalca
  src/generated/prisma/  generiran Prisma odjemalec (npm run prisma:generate)
  prisma/schema.prisma   tabele Zaposleni, Stranka, Projekt, Dodelitev, Ure
  tests/                 <vir>.test.ts, helpers.ts (callHandler, vloge), fakes.ts (lažna baza)
BuildManager/
  src/App.tsx            poti (react-router); vse razen /login in /register so za AuthProvider
  src/pages/             strani; vsaka sama kliče backend s fetch
  src/components/        AppSidebar (meni po vlogah), Layout, AuthProvider
  src/components/ui/     shadcn/ui komponente
  tests/                 Vitest + Testing Library v jsdom
mcp-server/              lastni MCP strežnik (stdio) za AI agenta, kliče REST API backenda; ukazi in priprava v mcp-server/README.md
docs/                    dokumentacija projekta (spodaj)
.claude/                 nastavitve agenta, hooki in skilli
.github/workflows/       CI/CD: lint, build, test, deploy (Netlify + Render)
```

## Dokumentacija: kdaj jo prebrati

| Kdaj | Kaj prebrati |
|---|---|
| nova funkcionalnost ali sprememba obnašanja | zgodbo v `docs/05-uporabniske-zgodbe/USx-*.md` (sprejemni kriteriji) in vloge v `docs/02-funkcionalnosti-in-obseg.md` |
| delo na specifikaciji | `docs/specs/NNN-ime/` (`spec.md`, `plan.md`, `tasks.md`), postopek v skillu `specifikacija-funkcionalnosti` |
| tabele in polja | `docs/03-podatkovni-model.md` in `backend/prisma/schema.prisma` |
| kje naj bo logika, avtentikacija, arhitektura | `docs/adr/` (0001 Supabase Auth, 0002 logika na backendu, 0003 enoten backend) |
| videz strani | `docs/06-wireframes.md` in slike v `docs/wireframes/` |
| kaj že deluje in kaj manjka | `docs/07-pregled-projekta.md` |

`docs/04` za prijavo še omenja Firebase. Velja ADR-0001 (Supabase Auth).

## Konvencije

Backend
- Plasti so route → middleware → controller → model. Prisma se uporablja samo v modelih, `req` in `res` samo v controllerjih.
- Izračuni, preverjanje vlog in lastništva so na backendu (ADR-0002). Frontend samo prikazuje in pošilja podatke.
- Napaka je `res.status(4xx).json({ code: "VALIDATION_ERROR", message: "…" })`. Koda je angleško z velikimi črkami, sporočilo je slovensko. Nepričakovane napake: `console.error` in 500 `SERVICE_ERROR`.
- Poslovne napake model vrže kot `<Vir>Error` s poljem `code` (glej `HourError` v `hourModel.ts`), controller jih pretvori v status.
- Poti API so angleške, v množini: `/api/hours`, `/api/projects/:id/assignments`.
- Funkcije in spremenljivke so poimenovane angleško (`listMonthlyHours`), polja baze in JSON slovensko kot v shemi (`steviloUr`, `id_Projekt`).
- Prisma `Decimal` pretvori z `.toNumber()`, datume vračaj kot niz `LLLL-MM-DD`.

Frontend
- Stran je `src/pages/<Ime>.tsx` s privzetim izvozom, pot v `App.tsx` je slovenska (`/ure`, `/projekti`).
- Naslov backenda je `import.meta.env.VITE_API_URL ?? "http://localhost:3000"`, žeton `localStorage.accessToken` gre v glavo `Authorization: Bearer …`.
- Ob odgovoru 401 počisti prijavo in preusmeri na `/login` (vzorec v `Hours.tsx`).
- Uporabljaj komponente `@/components/ui/*`, ikone `lucide-react` in Tailwind razrede. Vsa besedila so slovenska.
- Vloge so `ADMIN`, `PROJECT_MANAGER` in `WORKER`, vidnost povezav v meniju je v `AppSidebar.tsx`.

Testi
- Vsak sprejemni kriterij ima vsaj en test. `describe("US-xx Naslov zgodbe")`, ime testa pa slovensko pove, kaj se zgodi.
- Postopek in vzorci so v skillu `pisanje-testov`.

Git
- `main` je zaščiten: delo poteka v ločeni veji (`feature/us-14-…`, `docs/…`, `chore/…`), združi se prek PR, ko so checki `lint`, `build` in `test` zeleni.
- Sporočilo commita je `tip: kratek opis v slovenščini` (tipi `feat`, `fix`, `test`, `docs`, `chore`).

## Pred oddajo spremembe (obvezno)

1. V vsaki spremenjeni aplikaciji zaženi `npm run lint` in `npm test`, ob spremembi tipov, poti ali uvozov še `npm run build`.
2. Popravi vse napake. Ne izklapljaj pravil (`eslint-disable`), ne briši testov in jih ne preskakuj (`it.skip`), da bi bil rezultat zelen.
3. Pri funkcionalnosti iz `docs/specs/` odkljukaj opravljene naloge v `tasks.md`.
4. Commit, push in PR samo, ko to naroči uporabnik.

## Brez izrecne potrditve uporabnika NE spreminjaj

- `.github/workflows/` (CI/CD in deploy na produkcijo)
- `backend/prisma/schema.prisma` in ničesar, kar spremeni bazo (`prisma db push`, migracije). Baza je Supabase baza uporabnika, ne lokalna kopija.
- `backend/src/generated/` (nastane samo z `npm run prisma:generate`) in `BuildManager/src/components/ui/` (shadcn)
- okoljske datoteke (`.env`, `.env.example`), `backend/Dockerfile`, `BuildManager/public/_redirects`
- nastavitve agenta: `.claude/settings.json`, `.claude/hooks/`, `.mcp.json` in ta `AGENTS.md`
- odvisnosti v `package.json` (nov paket samo po dogovoru)

## Varnostne omejitve

Veljajo za vsakega agenta:

- Ne beri in ne urejaj `.env` datotek in zasebnih ključev (`*.pem`, `*.key`, `~/.ssh`). Skrivnosti (ključi, gesla, žetoni) ne zapisuj v kodo, dokumentacijo, konfiguracijo ali commite.
- Ne poganjaj `rm -rf`, `git push --force`, `git reset --hard`, `git clean -f`, `prisma migrate reset` in `prisma db push` z `--force-reset` ali `--accept-data-loss`.
- Pred `git push`, `npm install`, `prisma db push` in `gh pr merge` vprašaj uporabnika.
- Gesel ne vpisuj v aplikacijo. Če je za preverjanje potrebna prijava, jo opravi uporabnik.

V Claude Code so pravila tudi tehnično uveljavljena:

- `.claude/settings.json`: dovoljenja `deny` in `ask` za zgornje ukaze in datoteke.
- `.claude/hooks/guard-bash.mjs`: pred vsakim ukazom v terminalu blokira nevarne ukaze in dostop do `.env`.
- `.claude/hooks/lint-changed-file.mjs`: po urejanju `.ts`, `.tsx` ali `.mts` datoteke zažene `eslint --fix` in agentu vrne preostale napake.

## Skilli (`.claude/skills/`)

Skill je navodilo za postopek v `<skill>/SKILL.md`. Agent brez podpore za skille ustrezno datoteko prebere sam, preden začne postopek.

| Skill | Kdaj |
|---|---|
| `specifikacija-funkcionalnosti` | nova uporabniška zgodba: `spec.md` → `plan.md` → `tasks.md` → implementacija |
| `nova-api-koncna-tocka` | nova ali spremenjena končna točka backenda |
| `pisanje-testov` | testi za backend ali frontend |
| `nova-stran` | nova stran ali večja komponenta v frontendu |

## MCP strežniki (`.mcp.json`)

`.mcp.json` je zapis za Claude Code. Drugo orodje potrebuje iste strežnike v svoji konfiguraciji.

- `playwright`: brskalnik, s katerim agent preveri stran na http://localhost:5173 (izris, klikanje, napake v konzoli). Okno je vidno, prijavo vanj opravi uporabnik.
- `buildmanager`: strežnik iz `mcp-server/` z računom agenta (projektni vodja): projekti, stroški, vnos in pregled ur. Potrebuje `npm run build` v `mcp-server`, delujoč backend in poverilnice, ki jih v `mcp-server/.env` vpiše uporabnik. `vnesi_ure` piše v pravo bazo, zato ga kliči samo na zahtevo uporabnika.

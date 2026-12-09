# 002 – Stroški projekta: naloge

Izhajajo iz [plan.md](plan.md). Po vsaki opravljeni nalogi jo odkljukaj.

## Backend

- [x] **T1** – model: `getProjectCosts(projectId, managerId?)` s preverjanjem obstoja projekta in vodje (`NOT_FOUND`, `NOT_MANAGER`), branjem `steviloUr` in `urnaPostavka` vseh vnosov projekta in izračunom v celih številih z zaokroževanjem na koncu (`backend/src/models/projectModel.ts`) – SK-1, SK-2, SK-3, SK-4, SK-5
- [x] **T2** – controller: `showProjectCosts` z validacijo `id` (400), 403 za `WORKER` in vodjo tujega projekta, 404 za neobstoječ projekt (`backend/src/controllers/projectController.ts`) – SK-6
- [x] **T3** – route: `GET /:id/costs` z `requireEmployee` (`backend/src/routes/projectRoute.ts`)
- [x] **T4** – testi: `describe("US-08 Samodejni izračun stroškov projekta")` po tabeli v plan.md (`backend/tests/projects.test.ts`) – SK-1 do SK-6
- [x] **T5** – `npm run lint` in `npm test` v `backend`

## Frontend

- [x] **T6** – razdelek »Stroški projekta« (Delo, Material z opombo, Skupaj) za administratorja in vodjo projekta, nalaganje z `GET /api/projects/:id/costs`, stanja nalaganja in napake (`BuildManager/src/pages/ProjectDetails.tsx`) – SK-2, SK-3, SK-4, SK-5, SK-6
- [x] **T7** – testi strani po tabeli v plan.md (`BuildManager/tests/ProjectDetails.test.tsx`) – SK-2 do SK-6
- [x] **T8** – `npm run lint` in `npm test` v `BuildManager`

Pot (`App.tsx`) in meni (`AppSidebar.tsx`) ostaneta nespremenjena.

## Zaključek

- [x] **T9** – dokumentacija: pravica projektnega vodje v `docs/02-funkcionalnosti-in-obseg.md`, vrstica za US-08 v `docs/07-pregled-projekta.md`
- [x] **T10** – `npm run lint`, `npm test` in `npm run build` v `backend` in `BuildManager`
- [x] **T11** – preverjanje v brskalniku (Playwright MCP, prijavo opravi uporabnica): `ADMIN` (stroški projekta z urami in brez njih) in `PROJECT_MANAGER` (stroški svojega projekta), brez napak v konzoli
- [x] **T12** – kratek opis PR v `opis-pr.md` po predlogi

# 001 – Pregled mesečnih ur: naloge

Izhajajo iz [plan.md](plan.md). Po vsaki opravljeni nalogi jo odkljukaj.

## Backend

- [x] **T1** – model: `getMonthlyHours(year, month, employeeId?)` z vsemi zaposlenimi, ko `employeeId` ni podan, preverjanjem obstoja izbranega zaposlenega (`HourError("EMPLOYEE_NOT_FOUND")`), `zaposleni` pri vnosu in nova funkcija `summarizeHours` (seštevek v stotinkah, projekti po nazivu); vrne `{ hours, summary }` (`backend/src/models/hourModel.ts`) – SK-1, SK-2, SK-3, SK-5
- [x] **T2** – controller: `listMonthlyHours` z validacijo `employeeId` (400), 403 za `WORKER` in `PROJECT_MANAGER` z `employeeId`, 404 za neobstoječega zaposlenega, odgovor `{ hours, summary }` (`backend/src/controllers/hourController.ts`) – SK-4, SK-5
- [x] **T3** – testi: `describe("US-14 Pregled mesečnih ur zaposlenih")` po tabeli v plan.md, obstoječi test US-06 za mesečno evidenco prilagoditi novi obliki odgovora (`backend/tests/hours.test.ts`) – SK-1 do SK-5
- [x] **T4** – `npm run lint` in `npm test` v `backend`

Route (`hourRoute.ts`) ostane nespremenjen.

## Frontend

- [x] **T5** – izbira meseca in leta (dva nativna `<select>`), nalaganje evidence za izbrani mesec, tabela s seštevki iz `summary` in praznim stanjem, ponovno nalaganje po novem vnosu (`BuildManager/src/pages/Hours.tsx`) – SK-1, SK-2, SK-3
- [x] **T6** – pogled za `ADMIN`: naslov »Evidenca delovnih ur«, brez obrazca in brez klica `/api/projects/assigned`, izbira zaposlenega iz `GET /api/employees` z »Vsi zaposleni« in »(neaktiven)«, `employeeId` v zahtevku, stolpec »Zaposleni« (`BuildManager/src/pages/Hours.tsx`) – SK-4, SK-5
- [x] **T7** – testi strani po tabeli v plan.md (`BuildManager/tests/Hours.test.tsx`) – SK-1 do SK-5
- [x] **T8** – `npm run lint` in `npm test` v `BuildManager`

Pot (`App.tsx`) in meni (`AppSidebar.tsx`) ostaneta nespremenjena.

## Zaključek

- [x] **T9** – dokumentacija: opomba o US-14 in skritem obrazcu za `ADMIN` (`docs/07-pregled-projekta.md`)
- [x] **T10** – `npm run lint`, `npm test` in `npm run build` v `backend` in `BuildManager`
- [x] **T11** – preverjanje v brskalniku (Playwright MCP, prijavo opravi uporabnica): `WORKER` ali `PROJECT_MANAGER` (izbira meseca, seštevki, nov vnos) in `ADMIN` (vsi zaposleni, izbran zaposleni, brez obrazca), brez napak v konzoli
- [x] **T13** – popravek po pregledu: pravilna slovenska oblika besede »ura« v seštevkih (`formatHoursLabel` v `Hours.tsx`), test v `Hours.test.tsx`, pravilo v skillu `nova-stran` – SK-3
- [x] **T12** – opis PR po predlogi `opis-pr.md` iz `opombe.md`

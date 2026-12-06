---
name: nova-api-koncna-tocka
description: Postopek za dodajanje ali spreminjanje REST končne točke v backendu BuildManager (Express + Prisma) po plasteh route → middleware → controller → model, z validacijo, preverjanjem vlog, slovenskimi sporočili napak in testi. Uporabi vedno, ko dodajaš novo pot pod /api/..., spreminjaš obstoječo končno točko ali dodajaš poizvedbo v backend/src/models.
---

# Nova končna točka v backendu

Obstoječe končne točke so vzorec: `hourRoute.ts` → `hourController.ts` → `hourModel.ts` ter `tests/hours.test.ts`. Pred pisanjem preberi te datoteke. **Sheme baze ne spreminjaj** (`backend/prisma/schema.prisma`) brez potrditve uporabnika.

## 1. Določi pogodbo

Preden pišeš kodo, zapiši (v `plan.md` ali uporabniku):

- metodo in pot: angleško, v množini, pod obstoječim routerjem, če vir že obstaja (`GET /api/hours/summary`, ne `/api/getHours`)
- kdo sme klicati: `requireEmployee` (vsak prijavljen aktiven zaposleni, vloga v `res.locals.employee.role`) ali `requireAdmin` (samo `ADMIN`)
- vhod: query za GET, JSON body za POST/PATCH, `:id` v poti
- odgovor: objekt s ključem, ki pove vsebino (`{ hours: [...] }`, `{ summary: {...} }`), nikoli golo polje
- napake in statuse: 400, 401, 403, 404, 500

## 2. Model (`src/models/<vir>Model.ts`)

- Samo tukaj uporabljaj `prisma`. Izberi polja z `select`, ne vračaj celih zapisov.
- Poslovne napake vrži kot razred z `code`, controller jih preslika v statuse:

```ts
export type SummaryErrorCode = "EMPLOYEE_NOT_FOUND";

export class SummaryError extends Error {
  constructor(public readonly code: SummaryErrorCode) {
    super(code);
  }
}
```

- Serializiraj v obliko API: `Decimal` → `.toNumber()`, `Date` → `toISOString().slice(0, 10)`, ključi ID kot v obstoječem API (`id_Ure`, `id_Projekt`, `id_Zaposleni`).
- Izračune (vsote, stroški) delaj tukaj, ne v frontendu (ADR-0002). Denarne zneske zaokroži na 2 decimalki šele na koncu.
- Mesec kot obdobje: `gte: new Date(Date.UTC(year, month - 1, 1))`, `lt: new Date(Date.UTC(year, month, 1))`.

## 3. Controller (`src/controllers/<vir>Controller.ts`)

Vzorec:

```ts
export async function showSummary(req: Request, res: Response): Promise<void> {
  const month = parseMonth(req.query.month);
  if (!month) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Mesec mora biti podan v obliki LLLL-MM.",
    });
    return;
  }

  const employee = res.locals.employee as AuthenticatedEmployee;
  if (employee.role !== "ADMIN" && req.query.employeeId !== undefined) {
    res.status(403).json({ code: "FORBIDDEN", message: "Dostop ni dovoljen." });
    return;
  }

  try {
    res.json({ summary: await getSummary(employee.id, month.year, month.month) });
  } catch (error) {
    if (error instanceof SummaryError && error.code === "EMPLOYEE_NOT_FOUND") {
      res.status(404).json({ code: error.code, message: "Zaposleni ne obstaja." });
      return;
    }
    console.error("Napaka pri pridobivanju povzetka ur:", error);
    res.status(500).json({
      code: "SERVICE_ERROR",
      message: "Povzetka ur trenutno ni mogoče pridobiti.",
    });
  }
}
```

Pravila:
- Najprej validacija (400), nato pravice (403), nato klic modela v `try`.
- Vhodnih podatkov ne zaupaj: tipi (`Number.isInteger`, `typeof === "string"`), meje, datumi z `parseDate` in `parseMonth` (kopiraj iz `hourController.ts` ali ju premakni v skupno datoteko, če ju potrebuješ v več controllerjih).
- ID prijavljenega zaposlenega vzemi iz `res.locals.employee.id`, nikoli iz body ali query (razen ko `ADMIN` izrecno izbere drugega zaposlenega).
- Lastništvo preveri na backendu: `PROJECT_MANAGER` samo svoje projekte, `WORKER` samo svoje ure.
- Sporočila so slovenska in uporabniku razumljiva, `code` angleško z velikimi črkami.
- V `console.error` napiši slovenski opis, nikoli podatkov uporabnika ali žetonov.

## 4. Route (`src/routes/<vir>Route.ts`)

```ts
hourRouter.get("/summary", requireEmployee, showSummary);
```

- Specifične poti (`/summary`, `/assigned`) registriraj **pred** `/:id`, sicer jih ujame `/:id`.
- Nov router registriraj v `src/server.ts` z `app.use("/api/<vir>", <vir>Router)`.

## 5. Testi

Uporabi skill `pisanje-testov`. Za vsako končno točko vsaj:
- veljaven zahtevek vrne pričakovan status in obliko odgovora
- neveljaven vhod vrne 400 in ne kliče baze
- prepovedana vloga ali tuj vir vrne 403
- poizvedba v bazo dobi prave pogoje (`toHaveBeenCalledWith(expect.objectContaining({ where: … }))`)

Če model uporablja Prisma metodo, ki je v `tests/fakes.ts` še ni (npr. `ure.groupBy`), jo dodaj v `fakePrisma`.

## 6. Preverjanje

```bash
cd backend
npm run lint
npm test
DIRECT_URL=postgresql://ci:ci@localhost:5432/ci npm run build
```

Če frontend končno točko že kliče, posodobi tudi tip odgovora v strani in teste frontenda.

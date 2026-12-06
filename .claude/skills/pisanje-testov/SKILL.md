---
name: pisanje-testov
description: Konvencije in vzorci za pisanje testov v BuildManagerju z Vitest – backend (controllerji z lažno bazo fakePrisma in callHandler) in frontend (strani v jsdom z Testing Library in lažnim fetch). Uporabi, ko pišeš ali popravljaš teste, ko dodajaš funkcionalnost, ki potrebuje teste za sprejemne kriterije, ali ko test pade in ga je treba razumeti.
---

# Pisanje testov

Testi ne smejo potrebovati baze, Supabase, `.env` ali interneta. Teči morajo enako lokalno in v CI.

## Pravila za oba dela

- En `describe` na zgodbo: `describe("US-14 Pregled mesečnih ur zaposlenih", …)`.
- Ime testa je slovenski stavek o obnašanju: `it("delavec vidi samo svoje ure", …)`, ne `it("works")`.
- Vsak sprejemni kriterij (`SK-x` iz `spec.md`) pokrije vsaj en test. Pri zgodbah s specifikacijo dodaj oznako na konec imena: `it("… (SK-3)")`.
- Test preveri obnašanje (status, odgovor, kaj je na zaslonu), ne notranjih podrobnosti.
- Testov ne briši in ne preskakuj (`it.skip`, `it.only`), da bi CI postal zelen. Če je test napačen, ga popravi in razloži zakaj.
- Komentarji v testih so slovenski in povedo namen, ne kode.

## Backend (`backend/tests/<vir>.test.ts`)

Kako deluje:
- `tests/setup.ts` zamenja `src/config/prisma` z `fakePrisma` in Supabase z `fakeSupabaseAuth` (iz `tests/fakes.ts`).
- `mockReset: true` v `vitest.config.mts` pred vsakim testom pobriše odgovore lažne baze, zato vsak test sam določi, kaj baza vrne.
- `callHandler(handler, { employee, query, params, body, token })` iz `tests/helpers.ts` pokliče controller ali middleware in vrne `{ status, body, nextCalled, locals }`.
- Pripravljeni uporabniki: `admin` (id 1), `manager` (id 2), `worker` (id 3).

Vzorec:

```ts
import { describe, expect, it } from "vitest";

import { listMonthlyHours } from "../src/controllers/hourController";
import { fakePrisma } from "./fakes";
import { admin, callHandler, worker } from "./helpers";

// Vnos ur, kot ga vrne baza (Decimal ima metodo toNumber)
const savedHour = {
  id: 1,
  datum: new Date("2026-11-20"),
  steviloUr: { toNumber: () => 8 },
  urnaPostavka: { toNumber: () => 15 },
  projekt: { id: 10, naziv: "Hiša Novak" },
};

describe("US-06 Beleženje opravljenih delovnih ur", () => {
  it("mesečna evidenca vrne samo ure prijavljenega delavca", async () => {
    fakePrisma.ure.findMany.mockResolvedValue([savedHour]);

    const { status, body } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-11" },
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({ hours: [{ datum: "2026-11-20", steviloUr: 8 }] });
    expect(fakePrisma.ure.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ idZaposleni: worker.id }) }),
    );
  });
});
```

Kaj testirati pri končni točki:
1. uspešen zahtevek: status in oblika odgovora (`toMatchObject`)
2. neveljaven vhod: 400 in `expect(fakePrisma.<tabela>.<metoda>).not.toHaveBeenCalled()`
3. pravice: prepovedana vloga ali tuj vir vrne 403
4. pogoji poizvedbe: `toHaveBeenCalledWith(expect.objectContaining({ where: … }))`
5. poslovna napaka iz modela: pravilen status in `code`
6. izračuni: robni primeri (prazen seznam → 0, decimalke, zaokroževanje)

Nova Prisma metoda: če je v `fakePrisma` še ni (npr. `ure.groupBy`, `zaposleni.findMany`), jo dodaj v `tests/fakes.ts` kot `vi.fn()`.

Middleware (`requireEmployee`, `requireAdmin`) testiraj s `token` in `fakeSupabaseAuth.getUser.mockResolvedValue(...)`, kot v `tests/auth.test.ts`.

## Frontend (`BuildManager/tests/<Komponenta>.test.tsx`)

Kako deluje:
- Okolje je jsdom (`vitest.config.ts`), `tests/setup.ts` po vsakem testu počisti DOM, `localStorage` in lažni `fetch`.
- Klic na backend zamenjaš z `vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok, status, json }))`.
- Vlogo uporabnika nastaviš z `localStorage.setItem("user", JSON.stringify({ vloga: "ADMIN" }))` in žeton z `localStorage.setItem("accessToken", "token")`.
- Stran izrišeš v `MemoryRouter` z `Routes`, da delujeta `useNavigate` in preusmeritev na `/login`.

Vzorec:

```tsx
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import Hours from "@/pages/Hours";

// Namesto pravega backenda fetch vrne odgovor, ki ga določi test
function backendResponds(body: unknown, status = 200) {
  const fakeFetch = vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
  vi.stubGlobal("fetch", fakeFetch);
  return fakeFetch;
}

function renderPage(vloga = "WORKER") {
  localStorage.setItem("accessToken", "token");
  localStorage.setItem("user", JSON.stringify({ vloga }));
  render(
    <MemoryRouter initialEntries={["/ure"]}>
      <Routes>
        <Route path='/ure' element={<Hours />} />
        <Route path='/login' element={<p>Stran za prijavo</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("US-06 Evidenca ur (stran)", () => {
  it("ob poteku seje preusmeri na prijavo", async () => {
    backendResponds({}, 401);
    renderPage();
    expect(await screen.findByText("Stran za prijavo")).toBeTruthy();
  });
});
```

- Elemente iskaj tako, kot jih vidi uporabnik: `getByRole("button", { name: "Shrani" })`, `getByLabelText("Mesec")`, `findByText(...)` za asinhrono vsebino.
- Če stran naredi več klicev `fetch`, uporabi `mockImplementation((url) => …)` in odgovor izberi po URL.
- Komponente Radix (Select) v jsdom niso povsem podprte. Za izbiro raje uporabi nativni `<select>` ali preveri samo prikaz.

## Zagon

```bash
cd backend && npx vitest run tests/hours.test.ts   # en file
cd backend && npm test                              # vsi testi
cd BuildManager && npm test
npm run test:coverage                               # s pokritostjo (mapa coverage/)
```

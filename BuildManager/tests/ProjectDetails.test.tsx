import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import ProjectDetails from "@/pages/ProjectDetails";

// Projekt, ki ga vodi zaposleni z id 2
const project = {
  id_Projekt: 10,
  naziv: "Hiša Novak",
  opis: "Prenova hiše",
  lokacija: "Ljubljana",
  datumZacetka: "2026-09-01",
  datumZakljucka: "2026-12-31",
  dogovorjenaCena: 75000,
  status: "V_TEKU",
  stranka: { id_Stranka: 1, naziv: "Novak d. o. o." },
  vodjaProjekta: { id_Zaposleni: 2, ime: "Ana", priimek: "Kovač" },
};

const costs = { stroskiDela: 239.6, stroskiMateriala: 0, skupniStroski: 239.6 };

type BackendAnswer = { status?: number; body: unknown };

// Namesto pravega backenda fetch odgovori glede na naslov zahtevka
function backendResponds(costsAnswer: BackendAnswer = { body: { costs } }) {
  const fakeFetch = vi.fn().mockImplementation(async (url: string) => {
    let answer: BackendAnswer = { body: { project } };
    if (url.endsWith("/costs")) answer = costsAnswer;
    if (url.endsWith("/active-employees")) answer = { body: { employees: [] } };

    const status = answer.status ?? 200;
    return { ok: status < 400, status, json: async () => answer.body };
  });
  vi.stubGlobal("fetch", fakeFetch);
  return fakeFetch;
}

function costRequests(fakeFetch: ReturnType<typeof vi.fn>) {
  return fakeFetch.mock.calls
    .map(([url]) => String(url))
    .filter((url) => url.endsWith("/costs"));
}

function renderPage(user: { vloga: string; id_Zaposleni: number }) {
  localStorage.setItem("accessToken", "token");
  localStorage.setItem("user", JSON.stringify(user));
  render(
    <MemoryRouter initialEntries={["/projekti/10/detajli"]}>
      <Routes>
        <Route path='/projekti/:id/detajli' element={<ProjectDetails />} />
      </Routes>
    </MemoryRouter>,
  );
}

// Znesek v vrstici razdelka s stroški (Intl loči znesek in € z nedeljivim presledkom)
function amountFor(label: string) {
  const term = [...document.querySelectorAll("dt")].find(
    (element) => element.firstChild?.textContent === label,
  );
  return term?.nextElementSibling?.textContent?.replace(/\u00a0/g, " ");
}

const admin = { vloga: "ADMIN", id_Zaposleni: 1 };
const projectManager = { vloga: "PROJECT_MANAGER", id_Zaposleni: 2 };

describe("US-08 Samodejni izračun stroškov projekta (stran)", () => {
  it("administrator vidi strošek dela, materiala in skupni strošek v EUR (SK-3)", async () => {
    backendResponds();
    renderPage(admin);

    expect(await screen.findByText("Stroški projekta")).toBeTruthy();
    await waitFor(() => expect(amountFor("Delo")).toBe("239,60 €"));
    expect(amountFor("Material")).toBe("0,00 €");
    expect(amountFor("Skupaj")).toBe("239,60 €");
  });

  it("projekt brez ur prikaže 0,00 € in opombo, da evidence materiala še ni (SK-2, SK-5)", async () => {
    backendResponds({
      body: { costs: { stroskiDela: 0, stroskiMateriala: 0, skupniStroski: 0 } },
    });
    renderPage(admin);

    expect(await screen.findByText("Evidenca materiala še ni na voljo.")).toBeTruthy();
    expect(amountFor("Delo")).toBe("0,00 €");
    expect(amountFor("Material")).toBe("0,00 €");
    expect(amountFor("Skupaj")).toBe("0,00 €");
  });

  it("ob odprtju strani stroške zahteva od backenda (SK-4)", async () => {
    const fakeFetch = backendResponds();
    renderPage(admin);

    await waitFor(() =>
      expect(costRequests(fakeFetch)).toEqual([
        "http://localhost:3000/api/projects/10/costs",
      ]),
    );
  });

  it("vodja projekta vidi stroške svojega projekta (SK-6)", async () => {
    const fakeFetch = backendResponds();
    renderPage(projectManager);

    await waitFor(() => expect(amountFor("Skupaj")).toBe("239,60 €"));
    expect(costRequests(fakeFetch)).toHaveLength(1);
  });

  it.each([
    ["delavec", { vloga: "WORKER", id_Zaposleni: 3 }],
    ["vodja drugega projekta", { vloga: "PROJECT_MANAGER", id_Zaposleni: 5 }],
  ])("%s ne vidi stroškov in jih ne zahteva (SK-6)", async (_name, user) => {
    const fakeFetch = backendResponds();
    renderPage(user);

    expect(await screen.findByText("Hiša Novak")).toBeTruthy();
    expect(screen.queryByText("Stroški projekta")).toBeNull();
    expect(costRequests(fakeFetch)).toHaveLength(0);
  });

  it("napako pri stroških prikaže v razdelku, podatki projekta ostanejo", async () => {
    backendResponds({
      status: 500,
      body: { message: "Stroškov projekta trenutno ni mogoče izračunati." },
    });
    renderPage(admin);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Stroškov projekta trenutno ni mogoče izračunati.",
    );
    expect(screen.getByText("Hiša Novak")).toBeTruthy();
  });
});

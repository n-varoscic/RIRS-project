import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Hours from "@/pages/Hours";

const ana = { id_Zaposleni: 3, ime: "Ana", priimek: "Kovač" };
const marko = { id_Zaposleni: 4, ime: "Marko", priimek: "Zupan" };

// Mesečna evidenca, kot jo vrne backend; seštevke izračuna backend
const novemberHours = {
  hours: [
    {
      id_Ure: 3,
      datum: "2026-11-21",
      steviloUr: 6.5,
      urnaPostavka: 15,
      projekt: { id_Projekt: 10, naziv: "Hiša Novak" },
      zaposleni: ana,
    },
    {
      id_Ure: 2,
      datum: "2026-11-20",
      steviloUr: 8,
      urnaPostavka: 18,
      projekt: { id_Projekt: 10, naziv: "Hiša Novak" },
      zaposleni: marko,
    },
    {
      id_Ure: 1,
      datum: "2026-11-19",
      steviloUr: 4,
      urnaPostavka: 15,
      projekt: { id_Projekt: 11, naziv: "Prenova pisarne" },
      zaposleni: ana,
    },
  ],
  summary: {
    projekti: [
      { id_Projekt: 10, naziv: "Hiša Novak", steviloUr: 14.5 },
      { id_Projekt: 11, naziv: "Prenova pisarne", steviloUr: 4 },
    ],
    skupajUr: 18.5,
  },
};

const employees = [
  { ...ana, email: "ana@test.si", vloga: "WORKER", urnaPostavka: 15, aktiven: true },
  { ...marko, email: "marko@test.si", vloga: "WORKER", urnaPostavka: 18, aktiven: false },
];

type BackendAnswer = { status?: number; body: unknown };

// Namesto pravega backenda fetch odgovori glede na naslov zahtevka
function backendResponds(hoursAnswer: BackendAnswer = { body: novemberHours }) {
  const fakeFetch = vi.fn().mockImplementation(async (url: string) => {
    let answer: BackendAnswer = { body: {} };
    if (url.includes("/api/hours?")) answer = hoursAnswer;
    if (url.includes("/api/projects/assigned")) answer = { body: { projects: [] } };
    if (url.includes("/api/employees")) answer = { body: { employees } };

    const status = answer.status ?? 200;
    return { ok: status < 400, status, json: async () => answer.body };
  });
  vi.stubGlobal("fetch", fakeFetch);
  return fakeFetch;
}

// Naslovi vseh zahtevkov za mesečno evidenco
function hoursRequests(fakeFetch: ReturnType<typeof vi.fn>) {
  return fakeFetch.mock.calls
    .map(([url]) => String(url))
    .filter((url) => url.includes("/api/hours?"));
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

afterEach(() => {
  vi.useRealTimers();
});

describe("US-14 Pregled mesečnih ur zaposlenih (stran)", () => {
  it("privzeto naloži tekoči mesec, po izbiri meseca in leta pa izbrano obdobje (SK-1)", async () => {
    // Danes je 15. november 2026
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 15, 12));
    const fakeFetch = backendResponds();
    renderPage();

    await waitFor(() =>
      expect(hoursRequests(fakeFetch)).toEqual([
        "http://localhost:3000/api/hours?month=2026-11",
      ]),
    );
    expect(screen.getByText("november 2026")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Mesec"), { target: { value: "03" } });
    await waitFor(() =>
      expect(hoursRequests(fakeFetch).at(-1)).toContain("month=2026-03"),
    );

    fireEvent.change(screen.getByLabelText("Leto"), { target: { value: "2025" } });
    await waitFor(() =>
      expect(hoursRequests(fakeFetch).at(-1)).toContain("month=2025-03"),
    );
    expect(screen.getByText("marec 2025")).toBeTruthy();
  });

  it("pri vnosu prikaže datum, projekt in število ur (SK-2)", async () => {
    backendResponds();
    renderPage();

    expect(await screen.findByText("21. 11. 2026")).toBeTruthy();
    expect(screen.getAllByText("Hiša Novak")).toHaveLength(2);
    expect(screen.getByText("6,5")).toBeTruthy();
  });

  it("prikaže seštevke po projektih in skupno število ur, ki jih vrne backend (SK-3)", async () => {
    backendResponds();
    renderPage();

    expect(
      await screen.findByText("Hiša Novak: 14,5 ure · Prenova pisarne: 4 ure"),
    ).toBeTruthy();
    expect(screen.getByText("Skupaj: 18,5 ure")).toBeTruthy();
  });

  it.each([
    [1, "1 ura"],
    [2, "2 uri"],
    [3, "3 ure"],
    [4, "4 ure"],
    [5, "5 ur"],
    [11, "11 ur"],
    [101, "101 ura"],
    [6.5, "6,5 ure"],
  ])("seštevek %s ur zapiše v pravilni slovenski obliki »%s« (SK-3)", async (hours, label) => {
    backendResponds({
      body: {
        hours: [novemberHours.hours[0]],
        summary: { projekti: [], skupajUr: hours },
      },
    });
    renderPage();

    expect(await screen.findByText(`Skupaj: ${label}`)).toBeTruthy();
  });

  it("za prazen mesec prikaže sporočilo in skupno 0 ur (SK-3)", async () => {
    backendResponds({ body: { hours: [], summary: { projekti: [], skupajUr: 0 } } });
    renderPage();

    expect(
      await screen.findByText("V izbranem mesecu ni evidentiranih ur."),
    ).toBeTruthy();
    expect(screen.getByText("Skupaj: 0 ur")).toBeTruthy();
  });

  it.each(["WORKER", "PROJECT_MANAGER"])(
    "%s ne vidi izbire zaposlenega in zahteva samo svojo evidenco (SK-4)",
    async (vloga) => {
      const fakeFetch = backendResponds();
      renderPage(vloga);

      await screen.findByText("21. 11. 2026");
      expect(screen.getByText("Nov vnos")).toBeTruthy();
      expect(screen.queryByLabelText("Zaposleni")).toBeNull();
      expect(screen.queryByRole("columnheader", { name: "Zaposleni" })).toBeNull();
      expect(hoursRequests(fakeFetch).every((url) => !url.includes("employeeId"))).toBe(true);
      expect(fakeFetch.mock.calls.some(([url]) => String(url).includes("/api/employees"))).toBe(false);
    },
  );

  it("administrator vidi vse zaposlene in izbiro zaposlenega, obrazca za vnos pa ne (SK-5)", async () => {
    const fakeFetch = backendResponds();
    renderPage("ADMIN");

    expect(await screen.findByRole("option", { name: "Zupan Marko (neaktiven)" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Vsi zaposleni" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Kovač Ana" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Evidenca delovnih ur" })).toBeTruthy();
    expect(screen.queryByText("Nov vnos")).toBeNull();
    expect(
      fakeFetch.mock.calls.some(([url]) => String(url).includes("/api/projects/assigned")),
    ).toBe(false);

    // Brez izbire zaposlenega se zahtevajo ure vseh, pri vnosu je zaposleni
    expect(hoursRequests(fakeFetch)[0]).not.toContain("employeeId");
    expect(screen.getByRole("columnheader", { name: "Zaposleni" })).toBeTruthy();
    expect(await screen.findByText("Marko Zupan")).toBeTruthy();
  });

  it("administrator po izbiri zaposlenega zahteva samo njegovo evidenco (SK-5)", async () => {
    const fakeFetch = backendResponds();
    renderPage("ADMIN");

    await screen.findByRole("option", { name: "Kovač Ana" });
    fireEvent.change(screen.getByLabelText("Zaposleni"), { target: { value: "3" } });

    await waitFor(() =>
      expect(hoursRequests(fakeFetch).at(-1)).toContain("employeeId=3"),
    );
  });

  it("ob poteku seje preusmeri na prijavo", async () => {
    backendResponds({ status: 401, body: {} });
    renderPage();

    expect(await screen.findByText("Stran za prijavo")).toBeTruthy();
    expect(localStorage.getItem("accessToken")).toBeNull();
  });

  it("prikaže napako, ki jo vrne backend", async () => {
    backendResponds({
      status: 500,
      body: { message: "Delovnih ur trenutno ni mogoče pridobiti." },
    });
    renderPage();

    expect(
      (await screen.findByRole("alert")).textContent,
    ).toBe("Delovnih ur trenutno ni mogoče pridobiti.");
  });
});

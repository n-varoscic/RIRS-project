import { afterEach, describe, expect, it, vi } from "vitest";

import { backendResponds, connectToServer, routesCalled } from "./helpers";

const project = {
  id_Projekt: 4,
  naziv: "Projekt Agent",
  opis: "Testni projekt za agenta",
  lokacija: "Maribor",
  datumZacetka: "2026-12-01",
  datumZakljucka: "2026-12-31",
  dogovorjenaCena: 1000,
  status: "V_TEKU",
  stranka: { id_Stranka: 1, naziv: "Stranka1" },
  vodjaProjekta: { id_Zaposleni: 9, ime: "Agent", priimek: "BuildManager" },
};

const otherProject = { ...project, id_Projekt: 5, naziv: "Projekt Brez Dodelitve" };

const savedHour = {
  id_Ure: 30,
  datum: "2026-12-09",
  steviloUr: 7.5,
  urnaPostavka: 20,
  projekt: { id_Projekt: 4, naziv: "Projekt Agent" },
};

afterEach(() => {
  vi.useRealTimers();
});

describe("MCP strežnik: orodja", () => {
  it("seznam_projektov vrne vodene projekte in ali lahko agent nanje vnaša ure (SK-1)", async () => {
    backendResponds({
      "GET /api/projects": { body: { projects: [project, otherProject], clients: [], projectManagers: [] } },
      "GET /api/projects/assigned": { body: { projects: [{ id_Projekt: 4, naziv: "Projekt Agent", status: "V_TEKU" }] } },
    });
    const mcp = await connectToServer();

    const { isError, text } = await mcp.callTool("seznam_projektov");

    expect(isError).toBe(false);
    expect(JSON.parse(text)).toEqual({
      projekti: [
        {
          id_Projekt: 4,
          naziv: "Projekt Agent",
          stranka: "Stranka1",
          status: "V_TEKU",
          datumZakljucka: "2026-12-31",
          dogovorjenaCena: 1000,
          lahkoVnasaUre: true,
        },
        expect.objectContaining({ id_Projekt: 5, lahkoVnasaUre: false }),
      ],
    });
  });

  it("podrobnosti_projekta združi podatke projekta in stroške (SK-2)", async () => {
    const costs = { stroskiDela: 150, stroskiMateriala: 0, skupniStroski: 150 };
    backendResponds({
      "GET /api/projects/4": { body: { project } },
      "GET /api/projects/4/costs": { body: { costs } },
    });
    const mcp = await connectToServer();

    const { isError, text } = await mcp.callTool("podrobnosti_projekta", { idProjekt: 4 });

    expect(isError).toBe(false);
    expect(JSON.parse(text)).toEqual({ projekt: project, stroski: costs });
  });

  it.each([
    [403, "FORBIDDEN", "Dostop do tega projekta ni dovoljen."],
    [404, "NOT_FOUND", "Projekt ne obstaja."],
  ])("podrobnosti_projekta vrne napako %s backenda, strežnik deluje naprej (SK-2)", async (status, code, message) => {
    const fakeFetch = backendResponds({
      "GET /api/projects/7": { status, body: { code, message } },
      // Stroški imajo drugo sporočilo; orodje mora vrniti napako projekta, ne stroškov
      "GET /api/projects/7/costs": {
        status,
        body: { code, message: "Stroškov tega projekta ne morete pregledati." },
      },
      "GET /api/projects/4": { body: { project } },
      "GET /api/projects/4/costs": { body: { costs: {} } },
    });
    const mcp = await connectToServer();

    const failed = await mcp.callTool("podrobnosti_projekta", { idProjekt: 7 });
    const next = await mcp.callTool("podrobnosti_projekta", { idProjekt: 4 });

    expect(failed).toEqual({ isError: true, text: `${status} ${code}: ${message}` });
    expect(routesCalled(fakeFetch)).not.toContain("GET /api/projects/7/costs");
    expect(next.isError).toBe(false);
  });

  it("vnesi_ure pošlje vnos backendu in vrne shranjen vnos (SK-3)", async () => {
    const fakeFetch = backendResponds({ "POST /api/hours": { status: 201, body: { hour: savedHour } } });
    const mcp = await connectToServer();

    const { isError, text } = await mcp.callTool("vnesi_ure", {
      idProjekt: 4,
      datum: "2026-12-09",
      steviloUr: 7.5,
    });

    expect(isError).toBe(false);
    expect(JSON.parse(text)).toEqual({ vnos: savedHour });
    const hourCall = fakeFetch.mock.calls.find(([url]) => String(url).endsWith("/api/hours"));
    expect(JSON.parse(String(hourCall?.[1]?.body))).toEqual({
      idProjekt: 4,
      datum: "2026-12-09",
      steviloUr: 7.5,
    });
  });

  it.each([
    [{ idProjekt: 0, datum: "2026-12-09", steviloUr: 8 }, "večji od 0"],
    [{ idProjekt: 1.5, datum: "2026-12-09", steviloUr: 8 }, "celo število"],
    [{ idProjekt: 4, datum: "2026-02-30", steviloUr: 8 }, "Datum ne obstaja"],
    [{ idProjekt: 4, datum: "30.11.2026", steviloUr: 8 }, "LLLL-MM-DD"],
    [{ idProjekt: 4, datum: "2026-12-09", steviloUr: 0 }, "večje od 0"],
    [{ idProjekt: 4, datum: "2026-12-09", steviloUr: 25 }, "največ 24"],
  ])("vnesi_ure zavrne neveljaven vhod %j, preden pokliče backend (SK-3)", async (args, message) => {
    const fakeFetch = backendResponds({});
    const mcp = await connectToServer();

    const { isError, text } = await mcp.callTool("vnesi_ure", args);

    expect(isError).toBe(true);
    expect(text).toContain(message);
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("vnesi_ure vrne napako backenda, če agent ni dodeljen projektu (SK-3)", async () => {
    backendResponds({
      "POST /api/hours": {
        status: 403,
        body: {
          code: "PROJECT_NOT_ASSIGNED",
          message: "Ure lahko vpišete samo za projekt, na katerega ste dodeljeni.",
        },
      },
    });
    const mcp = await connectToServer();

    const result = await mcp.callTool("vnesi_ure", { idProjekt: 5, datum: "2026-12-09", steviloUr: 4 });

    expect(result).toEqual({
      isError: true,
      text: "403 PROJECT_NOT_ASSIGNED: Ure lahko vpišete samo za projekt, na katerega ste dodeljeni.",
    });
  });

  it("pregled_ur vrne vnose in seštevke backenda za izbrani mesec (SK-8)", async () => {
    const summary = { projekti: [{ id_Projekt: 4, naziv: "Projekt Agent", steviloUr: 7.5 }], skupajUr: 7.5 };
    const fakeFetch = backendResponds({
      "GET /api/hours?month=2026-11": { body: { hours: [savedHour], summary } },
    });
    const mcp = await connectToServer();

    const { isError, text } = await mcp.callTool("pregled_ur", { mesec: "2026-11" });

    expect(isError).toBe(false);
    expect(JSON.parse(text)).toEqual({
      mesec: "2026-11",
      vnosi: [{ datum: "2026-12-09", projekt: "Projekt Agent", id_Projekt: 4, steviloUr: 7.5 }],
      sestevki: summary,
    });
    expect(routesCalled(fakeFetch)).toContain("GET /api/hours?month=2026-11");
  });

  it("pregled_ur brez meseca uporabi tekoči mesec (SK-8)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 12));
    const fakeFetch = backendResponds({
      "GET /api/hours?month=2026-12": { body: { hours: [], summary: { projekti: [], skupajUr: 0 } } },
    });
    const mcp = await connectToServer();

    const { text } = await mcp.callTool("pregled_ur");

    expect(JSON.parse(text)).toMatchObject({ mesec: "2026-12", vnosi: [], sestevki: { skupajUr: 0 } });
    expect(routesCalled(fakeFetch)).toContain("GET /api/hours?month=2026-12");
  });

  it.each(["2026-13", "december", "2026-1"])(
    "pregled_ur zavrne neveljaven mesec %s, preden pokliče backend (SK-8)",
    async (mesec) => {
      const fakeFetch = backendResponds({});
      const mcp = await connectToServer();

      const { isError, text } = await mcp.callTool("pregled_ur", { mesec });

      expect(isError).toBe(true);
      expect(text).toContain("LLLL-MM");
      expect(fakeFetch).not.toHaveBeenCalled();
    },
  );

  it("brez poverilnic orodje vrne navodilo za nastavitev (SK-5)", async () => {
    backendResponds({});
    const mcp = await connectToServer({ apiUrl: "http://backend.test" });

    const result = await mcp.callTool("seznam_projektov");

    expect(result.isError).toBe(true);
    expect(result.text).toContain("BUILDMANAGER_PASSWORD");
  });
});

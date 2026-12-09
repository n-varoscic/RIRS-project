import { describe, expect, it } from "vitest";

import {
  addProject,
  editProject,
  showProjectCosts,
} from "../src/controllers/projectController";
import { fakePrisma } from "./fakes";
import { admin, callHandler, manager, worker } from "./helpers";

const newProject = {
  naziv: "Hiša Novak",
  opis: "Gradnja enodružinske hiše",
  idStranka: 1,
  idVodjaProjekta: 2,
  lokacija: "Maribor",
  datumZacetka: "2026-12-01",
  datumZakljucka: "2027-03-31",
  dogovorjenaCena: 50000,
};

const projectChanges = {
  opis: "Gradnja hiše z garažo",
  datumZacetka: "2026-12-15",
  datumZakljucka: "2027-04-30",
  status: "V_TEKU",
};

// Projekt, kot ga vrne baza po shranjevanju
const savedProject = {
  id: 10,
  naziv: "Hiša Novak",
  opis: "Gradnja enodružinske hiše",
  lokacija: "Maribor",
  datumZacetka: new Date("2026-12-01"),
  datumZakljucka: new Date("2027-03-31"),
  dogovorjenaCena: { toNumber: () => 50000 },
  status: "NACRTOVAN",
  stranka: { id: 1, naziv: "Gradnje d.o.o." },
  vodjaProjekta: { id: 2, ime: "Petra", priimek: "Horvat" },
};

describe("US-03 Ustvarjanje in načrtovanje projekta", () => {
  it("shrani projekt z začetnim statusom NACRTOVAN", async () => {
    fakePrisma.stranka.findUnique.mockResolvedValue({ id: 1 });
    fakePrisma.zaposleni.findFirst.mockResolvedValue({ id: 2 });
    fakePrisma.projekt.create.mockResolvedValue(savedProject);

    const { status } = await callHandler(addProject, { body: newProject });

    expect(status).toBe(201);
    expect(fakePrisma.projekt.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "NACRTOVAN" }) }),
    );
  });

  it("zavrne datum zaključka pred datumom začetka", async () => {
    const { status } = await callHandler(addProject, {
      body: { ...newProject, datumZacetka: "2027-03-31", datumZakljucka: "2026-12-01" },
    });

    expect(status).toBe(400);
    expect(fakePrisma.projekt.create).not.toHaveBeenCalled();
  });

  it("zavrne negativno dogovorjeno ceno", async () => {
    const { status } = await callHandler(addProject, {
      body: { ...newProject, dogovorjenaCena: -100 },
    });

    expect(status).toBe(400);
  });

  it("za vodjo sprejme samo aktivnega projektnega vodjo", async () => {
    fakePrisma.stranka.findUnique.mockResolvedValue({ id: 1 });
    fakePrisma.zaposleni.findFirst.mockResolvedValue(null);

    const { status, body } = await callHandler(addProject, { body: newProject });

    expect(status).toBe(400);
    expect(body).toMatchObject({ code: "MANAGER_NOT_AVAILABLE" });
    expect(fakePrisma.zaposleni.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 2, aktiven: true, vloga: "PROJECT_MANAGER" },
      }),
    );
  });
});

describe("US-04 Posodabljanje načrta in statusa projekta", () => {
  it("vodja pri svojem projektu spremeni samo opis, datuma in status, ne pa cene ali stranke", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    fakePrisma.projekt.update.mockResolvedValue(savedProject);

    const { status } = await callHandler(editProject, {
      params: { id: "10" },
      employee: manager,
      body: { ...projectChanges, dogovorjenaCena: 1, idStranka: 99 },
    });

    expect(status).toBe(200);
    expect(fakePrisma.projekt.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          opis: "Gradnja hiše z garažo",
          datumZacetka: new Date("2026-12-15"),
          datumZakljucka: new Date("2027-04-30"),
          status: "V_TEKU",
        },
      }),
    );
  });

  it("vodja ne more urejati projekta, ki ga ne vodi", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: 99 });

    const { status } = await callHandler(editProject, {
      params: { id: "10" },
      employee: manager,
      body: projectChanges,
    });

    expect(status).toBe(403);
    expect(fakePrisma.projekt.update).not.toHaveBeenCalled();
  });

  it("zavrne spremembo, pri kateri je zaključek pred začetkom", async () => {
    const { status, body } = await callHandler(editProject, {
      params: { id: "10" },
      employee: manager,
      body: { ...projectChanges, datumZakljucka: "2026-12-01" },
    });

    expect(status).toBe(400);
    expect(body).toMatchObject({
      message: "Datum zaključka ne sme biti pred datumom začetka.",
    });
  });

  it("delavec ne more urejati projekta", async () => {
    const { status } = await callHandler(editProject, {
      params: { id: "10" },
      employee: worker,
      body: projectChanges,
    });

    expect(status).toBe(403);
  });
});

// Vnos ur, kot ga za izračun stroškov vrne baza (Decimal ima metodo toNumber)
function costRow(hours: number, rate: number) {
  return {
    steviloUr: { toNumber: () => hours },
    urnaPostavka: { toNumber: () => rate },
  };
}

describe("US-08 Samodejni izračun stroškov projekta", () => {
  it("strošek dela je vsota ur × urna postavka, shranjena pri vnosu (SK-1)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    fakePrisma.ure.findMany.mockResolvedValue([costRow(8, 15), costRow(6.5, 18.4)]);

    const { status, body } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({ costs: { stroskiDela: 239.6 } });
    expect(fakePrisma.ure.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { idProjekt: 10 },
        select: { steviloUr: true, urnaPostavka: true },
      }),
    );
  });

  it("na cente zaokroži samo končni seštevek, ne vsakega vnosa (SK-1)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    // 3 × 0,33 × 10,01 = 9,9099 → 9,91 (pri vsakem vnosu posebej bi bilo 9,90)
    fakePrisma.ure.findMany.mockResolvedValue([
      costRow(0.33, 10.01),
      costRow(0.33, 10.01),
      costRow(0.33, 10.01),
    ]);

    const { body } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });

    expect(body).toMatchObject({ costs: { stroskiDela: 9.91 } });
  });

  it("strošek materiala je 0, ker evidence materiala še ni (SK-2)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    fakePrisma.ure.findMany.mockResolvedValue([costRow(8, 15)]);

    const { body } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });

    expect(body).toMatchObject({ costs: { stroskiMateriala: 0 } });
  });

  it("skupni strošek je vsota stroška dela in materiala (SK-3)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    fakePrisma.ure.findMany.mockResolvedValue([costRow(8, 15), costRow(6.5, 18.4)]);

    const { body } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });

    expect(body).toEqual({
      costs: { stroskiDela: 239.6, stroskiMateriala: 0, skupniStroski: 239.6 },
    });
  });

  it("stroške vsakič izračuna iz trenutnih vnosov in jih ne shrani (SK-4)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    fakePrisma.ure.findMany
      .mockResolvedValueOnce([costRow(8, 15)])
      // Med klicema je bil dodan nov vnos ur
      .mockResolvedValueOnce([costRow(8, 15), costRow(2, 20)]);

    const first = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });
    const second = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });

    expect(first.body).toMatchObject({ costs: { skupniStroski: 120 } });
    expect(second.body).toMatchObject({ costs: { skupniStroski: 160 } });
    expect(fakePrisma.projekt.update).not.toHaveBeenCalled();
  });

  it("projekt brez ur ima vse stroške 0 (SK-5)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    fakePrisma.ure.findMany.mockResolvedValue([]);

    const { status, body } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });

    expect(status).toBe(200);
    expect(body).toEqual({
      costs: { stroskiDela: 0, stroskiMateriala: 0, skupniStroski: 0 },
    });
  });

  it("administrator dobi stroške projekta, ki ga ne vodi (SK-6)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: 99 });
    fakePrisma.ure.findMany.mockResolvedValue([costRow(8, 15)]);

    const { status } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "10" },
    });

    expect(status).toBe(200);
  });

  it("projektni vodja dobi stroške projekta, ki ga vodi (SK-6)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: manager.id });
    fakePrisma.ure.findMany.mockResolvedValue([costRow(8, 15)]);

    const { status, body } = await callHandler(showProjectCosts, {
      employee: manager,
      params: { id: "10" },
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({ costs: { skupniStroski: 120 } });
  });

  it("projektni vodja ne dobi stroškov tujega projekta (SK-6)", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue({ idVodjaProjekta: 99 });

    const { status, body } = await callHandler(showProjectCosts, {
      employee: manager,
      params: { id: "10" },
    });

    expect(status).toBe(403);
    expect(body).toMatchObject({ code: "FORBIDDEN" });
    expect(fakePrisma.ure.findMany).not.toHaveBeenCalled();
  });

  it("delavec ne dobi stroškov in baza se ne kliče (SK-6)", async () => {
    const { status } = await callHandler(showProjectCosts, {
      employee: worker,
      params: { id: "10" },
    });

    expect(status).toBe(403);
    expect(fakePrisma.projekt.findUnique).not.toHaveBeenCalled();
    expect(fakePrisma.ure.findMany).not.toHaveBeenCalled();
  });

  it.each(["0", "-1", "abc"])("neveljaven identifikator projekta %s vrne 400", async (id) => {
    const { status } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id },
    });

    expect(status).toBe(400);
    expect(fakePrisma.projekt.findUnique).not.toHaveBeenCalled();
  });

  it("za neobstoječ projekt vrne 404", async () => {
    fakePrisma.projekt.findUnique.mockResolvedValue(null);

    const { status, body } = await callHandler(showProjectCosts, {
      employee: admin,
      params: { id: "999" },
    });

    expect(status).toBe(404);
    expect(body).toMatchObject({ code: "NOT_FOUND" });
  });
});

import { describe, expect, it } from "vitest";

import { addHour, listMonthlyHours } from "../src/controllers/hourController";
import { fakePrisma } from "./fakes";
import { admin, callHandler, manager, worker } from "./helpers";

const newHour = { idProjekt: 10, datum: "2026-11-20", steviloUr: 8 };

// Zaposleni, kot ga mesečna evidenca vrne pri vnosu
const ana = { id: worker.id, ime: "Ana", priimek: "Kovač" };
const marko = { id: 4, ime: "Marko", priimek: "Zupan" };

// Vnos ur, kot ga vrne baza po shranjevanju
const savedHour = {
  id: 1,
  datum: new Date("2026-11-20"),
  steviloUr: { toNumber: () => 8 },
  urnaPostavka: { toNumber: () => 15 },
  projekt: { id: 10, naziv: "Hiša Novak" },
};

describe("US-06 Beleženje opravljenih delovnih ur", () => {
  it.each([0, 25])("zavrne vnos %s ur (dovoljeno je več kot 0 in največ 24)", async (hours) => {
    const { status } = await callHandler(addHour, {
      employee: worker,
      body: { ...newHour, steviloUr: hours },
    });

    expect(status).toBe(400);
    expect(fakePrisma.ure.create).not.toHaveBeenCalled();
  });

  it("zavrne datum, ki ne obstaja", async () => {
    const { status } = await callHandler(addHour, {
      employee: worker,
      body: { ...newHour, datum: "2026-02-30" },
    });

    expect(status).toBe(400);
  });

  it("zavrne vnos za projekt, na katerega delavec ni dodeljen", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ urnaPostavka: 15 });
    fakePrisma.dodelitev.findUnique.mockResolvedValue(null);

    const { status } = await callHandler(addHour, { employee: worker, body: newHour });

    expect(status).toBe(403);
    expect(fakePrisma.ure.create).not.toHaveBeenCalled();
  });

  it("vnos poveže s prijavljenim delavcem in shrani njegovo trenutno urno postavko", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ urnaPostavka: 15 });
    fakePrisma.dodelitev.findUnique.mockResolvedValue({ id: 1 });
    fakePrisma.ure.create.mockResolvedValue(savedHour);

    // Delavec poskusi ure vpisati v imenu drugega zaposlenega (id 99)
    const { status } = await callHandler(addHour, {
      employee: worker,
      body: { ...newHour, steviloUr: 24, idZaposleni: 99 },
    });

    expect(status).toBe(201);
    expect(fakePrisma.ure.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          idProjekt: 10,
          idZaposleni: worker.id,
          datum: new Date("2026-11-20"),
          steviloUr: 24,
          urnaPostavka: 15,
        },
      }),
    );
  });

  it("mesečna evidenca vrne samo ure prijavljenega delavca v izbranem mesecu", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: worker.id });
    fakePrisma.ure.findMany.mockResolvedValue([{ ...savedHour, zaposleni: ana }]);

    const { status, body } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-11" },
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({ hours: [{ datum: "2026-11-20", steviloUr: 8 }] });
    expect(fakePrisma.ure.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          idZaposleni: worker.id,
          datum: { gte: new Date("2026-11-01"), lt: new Date("2026-12-01") },
        },
      }),
    );
  });

  it("mesečna evidenca zavrne neveljaven mesec", async () => {
    const { status } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-13" },
    });

    expect(status).toBe(400);
  });
});

// Vrstica mesečne evidence, kot jo vrne baza
function monthlyRow(
  id: number,
  datum: string,
  hours: number,
  projekt: { id: number; naziv: string },
  zaposleni = ana,
) {
  return {
    id,
    datum: new Date(datum),
    steviloUr: { toNumber: () => hours },
    urnaPostavka: { toNumber: () => 15 },
    projekt,
    zaposleni,
  };
}

const novak = { id: 10, naziv: "Hiša Novak" };
const prenova = { id: 11, naziv: "Prenova pisarne" };

describe("US-14 Pregled mesečnih ur zaposlenih", () => {
  it("delavec dobi samo svoje ure v izbranem mesecu (SK-1)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: worker.id });
    fakePrisma.ure.findMany.mockResolvedValue([]);

    const { status } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-10" },
    });

    expect(status).toBe(200);
    expect(fakePrisma.ure.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          idZaposleni: worker.id,
          datum: { gte: new Date("2026-10-01"), lt: new Date("2026-11-01") },
        },
      }),
    );
  });

  it("decembrsko obdobje se konča pred 1. januarjem naslednjega leta (SK-1)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: worker.id });
    fakePrisma.ure.findMany.mockResolvedValue([]);

    await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-12" },
    });

    expect(fakePrisma.ure.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          datum: { gte: new Date("2026-12-01"), lt: new Date("2027-01-01") },
        }),
      }),
    );
  });

  it.each(["2026-13", "2026-1", "november"])(
    "neveljaven mesec %s vrne 400 in baze ne kliče (SK-1)",
    async (month) => {
      const { status } = await callHandler(listMonthlyHours, {
        employee: worker,
        query: { month },
      });

      expect(status).toBe(400);
      expect(fakePrisma.ure.findMany).not.toHaveBeenCalled();
    },
  );

  it("vsak vnos ima datum, naziv projekta in število ur (SK-2)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: worker.id });
    fakePrisma.ure.findMany.mockResolvedValue([
      monthlyRow(2, "2026-11-21", 6.5, novak),
    ]);

    const { body } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-11" },
    });

    expect(body).toMatchObject({
      hours: [
        {
          id_Ure: 2,
          datum: "2026-11-21",
          steviloUr: 6.5,
          projekt: { id_Projekt: 10, naziv: "Hiša Novak" },
        },
      ],
    });
  });

  it("izračuna seštevek ur po projektih in skupno število ur (SK-3)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: worker.id });
    fakePrisma.ure.findMany.mockResolvedValue([
      monthlyRow(3, "2026-11-22", 4, prenova),
      monthlyRow(2, "2026-11-21", 6.5, novak),
      monthlyRow(1, "2026-11-20", 8, novak),
    ]);

    const { body } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-11" },
    });

    // Projekti so razvrščeni po nazivu
    expect(body).toMatchObject({
      summary: {
        projekti: [
          { id_Projekt: 10, naziv: "Hiša Novak", steviloUr: 14.5 },
          { id_Projekt: 11, naziv: "Prenova pisarne", steviloUr: 4 },
        ],
        skupajUr: 18.5,
      },
    });
  });

  it("seštevek decimalnih ur ni napačen zaradi plavajoče vejice (SK-3)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: worker.id });
    fakePrisma.ure.findMany.mockResolvedValue([
      monthlyRow(2, "2026-11-21", 0.1, novak),
      monthlyRow(1, "2026-11-20", 0.2, novak),
    ]);

    const { body } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-11" },
    });

    expect(body).toMatchObject({
      summary: { projekti: [{ steviloUr: 0.3 }], skupajUr: 0.3 },
    });
  });

  it("prazen mesec vrne prazne seštevke in 0 ur (SK-3)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: worker.id });
    fakePrisma.ure.findMany.mockResolvedValue([]);

    const { status, body } = await callHandler(listMonthlyHours, {
      employee: worker,
      query: { month: "2026-11" },
    });

    expect(status).toBe(200);
    expect(body).toEqual({ hours: [], summary: { projekti: [], skupajUr: 0 } });
  });

  it.each([
    ["delavec", worker],
    ["projektni vodja", manager],
  ])("%s ne more pregledati ur drugega zaposlenega (SK-4)", async (_name, employee) => {
    const { status, body } = await callHandler(listMonthlyHours, {
      employee,
      query: { month: "2026-11", employeeId: "4" },
    });

    expect(status).toBe(403);
    expect(body).toMatchObject({ code: "FORBIDDEN" });
    expect(fakePrisma.ure.findMany).not.toHaveBeenCalled();
  });

  it("administrator brez izbranega zaposlenega dobi ure vseh zaposlenih (SK-5)", async () => {
    fakePrisma.ure.findMany.mockResolvedValue([
      monthlyRow(2, "2026-11-21", 6, novak, marko),
      monthlyRow(1, "2026-11-20", 8, novak, ana),
    ]);

    const { status, body } = await callHandler(listMonthlyHours, {
      employee: admin,
      query: { month: "2026-11" },
    });

    expect(status).toBe(200);
    expect(fakePrisma.ure.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          datum: { gte: new Date("2026-11-01"), lt: new Date("2026-12-01") },
        },
      }),
    );
    expect(body).toMatchObject({
      hours: [
        { zaposleni: { id_Zaposleni: 4, ime: "Marko", priimek: "Zupan" } },
        { zaposleni: { id_Zaposleni: worker.id, ime: "Ana", priimek: "Kovač" } },
      ],
      summary: { skupajUr: 14 },
    });
  });

  it("administrator z izbranim zaposlenim dobi samo njegove ure (SK-5)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue({ id: 4 });
    fakePrisma.ure.findMany.mockResolvedValue([
      monthlyRow(2, "2026-11-21", 6, novak, marko),
    ]);

    const { status, body } = await callHandler(listMonthlyHours, {
      employee: admin,
      query: { month: "2026-11", employeeId: "4" },
    });

    expect(status).toBe(200);
    expect(fakePrisma.ure.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ idZaposleni: 4 }),
      }),
    );
    expect(body).toMatchObject({ summary: { skupajUr: 6 } });
  });

  it("administrator za neobstoječega zaposlenega dobi 404 (SK-5)", async () => {
    fakePrisma.zaposleni.findUnique.mockResolvedValue(null);

    const { status, body } = await callHandler(listMonthlyHours, {
      employee: admin,
      query: { month: "2026-11", employeeId: "99" },
    });

    expect(status).toBe(404);
    expect(body).toMatchObject({ code: "EMPLOYEE_NOT_FOUND" });
    expect(fakePrisma.ure.findMany).not.toHaveBeenCalled();
  });

  it.each(["0", "-1", "abc", "1.5", ""])(
    "neveljaven izbran zaposleni %j vrne 400 (SK-5)",
    async (employeeId) => {
      const { status } = await callHandler(listMonthlyHours, {
        employee: admin,
        query: { month: "2026-11", employeeId },
      });

      expect(status).toBe(400);
      expect(fakePrisma.ure.findMany).not.toHaveBeenCalled();
    },
  );
});

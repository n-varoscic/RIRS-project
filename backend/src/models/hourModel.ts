import { prisma } from "../config/prisma";

export type HourErrorCode = "PROJECT_NOT_ASSIGNED" | "EMPLOYEE_NOT_FOUND";

export class HourError extends Error {
  constructor(public readonly code: HourErrorCode) {
    super(code);
  }
}

const hourSelection = {
  id: true,
  datum: true,
  steviloUr: true,
  urnaPostavka: true,
  projekt: {
    select: {
      id: true,
      naziv: true,
    },
  },
} as const;

function serializeHour(hour: {
  id: number;
  datum: Date;
  steviloUr: { toNumber(): number };
  urnaPostavka: { toNumber(): number };
  projekt: { id: number; naziv: string };
}) {
  return {
    id_Ure: hour.id,
    datum: hour.datum.toISOString().slice(0, 10),
    steviloUr: hour.steviloUr.toNumber(),
    urnaPostavka: hour.urnaPostavka.toNumber(),
    projekt: {
      id_Projekt: hour.projekt.id,
      naziv: hour.projekt.naziv,
    },
  };
}

export async function createHourEntry(
  employeeId: number,
  projectId: number,
  date: Date,
  numberOfHours: number,
) {
  const [employee, assignment] = await Promise.all([
    prisma.zaposleni.findUnique({
      where: { id: employeeId },
      select: { urnaPostavka: true },
    }),
    prisma.dodelitev.findUnique({
      where: {
        idProjekt_idZaposleni: {
          idProjekt: projectId,
          idZaposleni: employeeId,
        },
      },
      select: { id: true },
    }),
  ]);

  if (!employee) throw new HourError("EMPLOYEE_NOT_FOUND");
  if (!assignment) throw new HourError("PROJECT_NOT_ASSIGNED");

  const hour = await prisma.ure.create({
    data: {
      idProjekt: projectId,
      idZaposleni: employeeId,
      datum: date,
      steviloUr: numberOfHours,
      urnaPostavka: employee.urnaPostavka,
    },
    select: hourSelection,
  });

  return serializeHour(hour);
}

const monthlyHourSelection = {
  ...hourSelection,
  zaposleni: {
    select: {
      id: true,
      ime: true,
      priimek: true,
    },
  },
} as const;

function serializeMonthlyHour(
  hour: Parameters<typeof serializeHour>[0] & {
    zaposleni: { id: number; ime: string; priimek: string };
  },
) {
  return {
    ...serializeHour(hour),
    zaposleni: {
      id_Zaposleni: hour.zaposleni.id,
      ime: hour.zaposleni.ime,
      priimek: hour.zaposleni.priimek,
    },
  };
}

// Seštevek po projektih in skupno. Ure se seštevajo v stotinkah,
// da vsota ni napačna zaradi plavajoče vejice (npr. 0,1 + 0,2).
export function summarizeHours(
  hours: { steviloUr: number; projekt: { id_Projekt: number; naziv: string } }[],
) {
  const projects = new Map<
    number,
    { id_Projekt: number; naziv: string; hundredths: number }
  >();
  let totalHundredths = 0;

  for (const hour of hours) {
    const hundredths = Math.round(hour.steviloUr * 100);
    totalHundredths += hundredths;

    const project = projects.get(hour.projekt.id_Projekt);
    if (project) {
      project.hundredths += hundredths;
    } else {
      projects.set(hour.projekt.id_Projekt, { ...hour.projekt, hundredths });
    }
  }

  return {
    projekti: [...projects.values()]
      .sort((first, second) => first.naziv.localeCompare(second.naziv, "sl"))
      .map(({ id_Projekt, naziv, hundredths }) => ({
        id_Projekt,
        naziv,
        steviloUr: hundredths / 100,
      })),
    skupajUr: totalHundredths / 100,
  };
}

// Brez employeeId vrne ure vseh zaposlenih (pregled za administratorja)
export async function getMonthlyHours(
  year: number,
  month: number,
  employeeId?: number,
) {
  if (employeeId !== undefined) {
    const employee = await prisma.zaposleni.findUnique({
      where: { id: employeeId },
      select: { id: true },
    });
    if (!employee) throw new HourError("EMPLOYEE_NOT_FOUND");
  }

  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));

  const rows = await prisma.ure.findMany({
    where: {
      ...(employeeId === undefined ? {} : { idZaposleni: employeeId }),
      datum: { gte: start, lt: end },
    },
    select: monthlyHourSelection,
    orderBy: [{ datum: "desc" }, { id: "desc" }],
  });

  const hours = rows.map(serializeMonthlyHour);
  return { hours, summary: summarizeHours(hours) };
}

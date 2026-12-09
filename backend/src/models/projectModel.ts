import { prisma } from "../config/prisma";

type NewProject = {
  naziv: string;
  opis: string;
  idStranka: number;
  idVodjaProjekta: number;
  lokacija: string;
  datumZacetka: Date;
  datumZakljucka: Date;
  dogovorjenaCena: number;
};

type ProjectUpdate = {
  opis: string;
  datumZacetka: Date;
  datumZakljucka: Date;
  status: ProjectStatus;
};

export const projectStatuses = [
  "NACRTOVAN",
  "V_TEKU",
  "ZAKLJUCEN",
  "PREKLICAN",
] as const;

export type ProjectStatus = (typeof projectStatuses)[number];

export type ProjectErrorCode =
  | "CLIENT_NOT_FOUND"
  | "MANAGER_NOT_AVAILABLE"
  | "NOT_MANAGER"
  | "NOT_FOUND";

export type AssignmentErrorCode =
  | "ASSIGNMENT_NOT_FOUND"
  | "DUPLICATE_ASSIGNMENT"
  | "EMPLOYEE_NOT_AVAILABLE"
  | "NOT_MANAGER"
  | "PROJECT_NOT_FOUND";

export class ProjectError extends Error {
  constructor(public readonly code: ProjectErrorCode) {
    super(code);
  }
}

export class AssignmentError extends Error {
  constructor(public readonly code: AssignmentErrorCode) {
    super(code);
  }
}

const projectSelection = {
  id: true,
  naziv: true,
  opis: true,
  lokacija: true,
  datumZacetka: true,
  datumZakljucka: true,
  dogovorjenaCena: true,
  status: true,
  stranka: { select: { id: true, naziv: true } },
  vodjaProjekta: { select: { id: true, ime: true, priimek: true } },
} as const;

function serializeProject(project: {
  id: number;
  naziv: string;
  opis: string;
  lokacija: string;
  datumZacetka: Date;
  datumZakljucka: Date;
  dogovorjenaCena: { toNumber(): number };
  status: string;
  stranka: { id: number; naziv: string };
  vodjaProjekta: { id: number; ime: string; priimek: string };
}) {
  return {
    id_Projekt: project.id,
    naziv: project.naziv,
    opis: project.opis,
    lokacija: project.lokacija,
    datumZacetka: project.datumZacetka.toISOString().slice(0, 10),
    datumZakljucka: project.datumZakljucka.toISOString().slice(0, 10),
    dogovorjenaCena: project.dogovorjenaCena.toNumber(),
    status: project.status,
    stranka: {
      id_Stranka: project.stranka.id,
      naziv: project.stranka.naziv,
    },
    vodjaProjekta: {
      id_Zaposleni: project.vodjaProjekta.id,
      ime: project.vodjaProjekta.ime,
      priimek: project.vodjaProjekta.priimek,
    },
  };
}

export async function getProjectPageData(managerId?: number) {
  const [projects, clients, projectManagers] = await Promise.all([
    prisma.projekt.findMany({
      where: managerId === undefined ? undefined : { idVodjaProjekta: managerId },
      select: projectSelection,
      orderBy: { datumZacetka: "desc" },
    }),
    managerId === undefined
      ? prisma.stranka.findMany({
          select: { id: true, naziv: true },
          orderBy: { naziv: "asc" },
        })
      : [],
    managerId === undefined
      ? prisma.zaposleni.findMany({
          where: { aktiven: true, vloga: "PROJECT_MANAGER" },
          select: { id: true, ime: true, priimek: true },
          orderBy: [{ priimek: "asc" }, { ime: "asc" }],
        })
      : [],
  ]);

  return {
    projects: projects.map(serializeProject),
    clients: clients.map((client) => ({
      id_Stranka: client.id,
      naziv: client.naziv,
    })),
    projectManagers: projectManagers.map((manager) => ({
      id_Zaposleni: manager.id,
      ime: manager.ime,
      priimek: manager.priimek,
    })),
  };
}

export async function getProject(id: number) {
  const project = await prisma.projekt.findUnique({
    where: { id },
    select: projectSelection,
  });

  if (!project) throw new ProjectError("NOT_FOUND");
  return serializeProject(project);
}

// Brez managerId (administrator) so dovoljeni vsi projekti, sicer samo vodjev
export async function getProjectCosts(projectId: number, managerId?: number) {
  const project = await prisma.projekt.findUnique({
    where: { id: projectId },
    select: { idVodjaProjekta: true },
  });

  if (!project) throw new ProjectError("NOT_FOUND");
  if (managerId !== undefined && project.idVodjaProjekta !== managerId) {
    throw new ProjectError("NOT_MANAGER");
  }

  const hours = await prisma.ure.findMany({
    where: { idProjekt: projectId },
    select: { steviloUr: true, urnaPostavka: true },
  });

  // Obe polji imata dve decimalki, zato je zmnožek v desettisočinkah evra
  // natančno celo število. Na cente se zaokroži šele končni seštevek.
  const laborTenThousandths = hours.reduce(
    (sum, hour) =>
      sum +
      Math.round(hour.steviloUr.toNumber() * 100) *
        Math.round(hour.urnaPostavka.toNumber() * 100),
    0,
  );
  const laborCents = Math.round(laborTenThousandths / 100);
  // Evidence materiala (US-07) še ni
  const materialCents = 0;

  return {
    stroskiDela: laborCents / 100,
    stroskiMateriala: materialCents / 100,
    skupniStroski: (laborCents + materialCents) / 100,
  };
}

export async function getAssignedProjects(employeeId: number) {
  const assignments = await prisma.dodelitev.findMany({
    where: { idZaposleni: employeeId },
    select: {
      projekt: {
        select: {
          id: true,
          naziv: true,
          status: true,
        },
      },
    },
    orderBy: { projekt: { naziv: "asc" } },
  });

  return assignments.map(({ projekt }) => ({
    id_Projekt: projekt.id,
    naziv: projekt.naziv,
    status: projekt.status,
  }));
}

export async function createProject(input: NewProject) {
  const [client, manager] = await Promise.all([
    prisma.stranka.findUnique({
      where: { id: input.idStranka },
      select: { id: true },
    }),
    prisma.zaposleni.findFirst({
      where: {
        id: input.idVodjaProjekta,
        aktiven: true,
        vloga: "PROJECT_MANAGER",
      },
      select: { id: true },
    }),
  ]);

  if (!client) throw new ProjectError("CLIENT_NOT_FOUND");
  if (!manager) throw new ProjectError("MANAGER_NOT_AVAILABLE");

  const project = await prisma.projekt.create({
    data: {
      naziv: input.naziv.trim(),
      opis: input.opis.trim(),
      idStranka: input.idStranka,
      idVodjaProjekta: input.idVodjaProjekta,
      lokacija: input.lokacija.trim(),
      datumZacetka: input.datumZacetka,
      datumZakljucka: input.datumZakljucka,
      dogovorjenaCena: input.dogovorjenaCena,
      status: "NACRTOVAN",
    },
    select: projectSelection,
  });

  return serializeProject(project);
}

export async function updateProject(
  id: number,
  managerId: number | undefined,
  input: ProjectUpdate,
) {
  const existingProject = await prisma.projekt.findUnique({
    where: { id },
    select: { idVodjaProjekta: true },
  });

  if (!existingProject) throw new ProjectError("NOT_FOUND");
  if (
    managerId !== undefined &&
    existingProject.idVodjaProjekta !== managerId
  ) {
    throw new ProjectError("NOT_MANAGER");
  }

  const project = await prisma.projekt.update({
    where: { id },
    data: {
      opis: input.opis.trim(),
      datumZacetka: input.datumZacetka,
      datumZakljucka: input.datumZakljucka,
      status: input.status,
    },
    select: projectSelection,
  });

  return serializeProject(project);
}

export async function createProjectAssignment(
  projectId: number,
  managerId: number,
  employeeId: number,
) {
  const [project, employee] = await Promise.all([
    prisma.projekt.findUnique({
      where: { id: projectId },
      select: { idVodjaProjekta: true },
    }),
    prisma.zaposleni.findFirst({
      where: { id: employeeId, aktiven: true },
      select: { id: true },
    }),
  ]);

  if (!project) throw new AssignmentError("PROJECT_NOT_FOUND");
  if (project.idVodjaProjekta !== managerId) {
    throw new AssignmentError("NOT_MANAGER");
  }
  if (!employee) throw new AssignmentError("EMPLOYEE_NOT_AVAILABLE");

  try {
    const assignment = await prisma.dodelitev.create({
      data: {
        idProjekt: projectId,
        idZaposleni: employeeId,
      },
      select: {
        id: true,
        idProjekt: true,
        idZaposleni: true,
      },
    });

    return {
      id_Dodelitve: assignment.id,
      id_Projekt: assignment.idProjekt,
      id_Zaposleni: assignment.idZaposleni,
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new AssignmentError("DUPLICATE_ASSIGNMENT");
    }

    throw error;
  }
}

export async function deleteProjectAssignment(
  projectId: number,
  managerId: number,
  employeeId: number,
) {
  const project = await prisma.projekt.findUnique({
    where: { id: projectId },
    select: { idVodjaProjekta: true },
  });

  if (!project) throw new AssignmentError("PROJECT_NOT_FOUND");
  if (project.idVodjaProjekta !== managerId) {
    throw new AssignmentError("NOT_MANAGER");
  }

  const result = await prisma.dodelitev.deleteMany({
    where: {
      idProjekt: projectId,
      idZaposleni: employeeId,
    },
  });

  if (result.count === 0) {
    throw new AssignmentError("ASSIGNMENT_NOT_FOUND");
  }
}

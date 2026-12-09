import { z } from "zod";

import type { BackendClient } from "./backendClient.js";

// Oblike odgovorov backenda, ki jih orodja uporabljajo
type Project = {
  id_Projekt: number;
  naziv: string;
  status: string;
  datumZakljucka: string;
  dogovorjenaCena: number;
  stranka: { id_Stranka: number; naziv: string };
};

type HourEntry = {
  id_Ure: number;
  datum: string;
  steviloUr: number;
  projekt: { id_Projekt: number; naziv: string };
};

type HoursSummary = {
  projekti: { id_Projekt: number; naziv: string; steviloUr: number }[];
  skupajUr: number;
};

function isRealDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const projectId = z
  .number()
  .int("Identifikator projekta mora biti celo število.")
  .positive("Identifikator projekta mora biti večji od 0.")
  .describe("Identifikator projekta (id_Projekt iz seznam_projektov).");

export const projectDetailsInput = z.object({ idProjekt: projectId });

export const addHoursInput = z.object({
  idProjekt: projectId,
  datum: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Datum mora biti v obliki LLLL-MM-DD.")
    .refine(isRealDate, "Datum ne obstaja.")
    .describe("Datum opravljenega dela v obliki LLLL-MM-DD."),
  steviloUr: z
    .number()
    .gt(0, "Število ur mora biti večje od 0.")
    .lte(24, "Število ur je lahko največ 24.")
    .describe("Število opravljenih ur, več kot 0 in največ 24 (npr. 7.5)."),
});

export const monthlyHoursInput = z.object({
  mesec: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mesec mora biti v obliki LLLL-MM.")
    .optional()
    .describe("Mesec v obliki LLLL-MM. Brez njega tekoči mesec."),
});

// seznam_projektov: projekti, ki jih agent vodi, in ali lahko nanje vnaša ure
export async function listProjects(client: BackendClient) {
  const [led, assigned] = await Promise.all([
    client.request<{ projects: Project[] }>("GET", "/api/projects"),
    client.request<{ projects: { id_Projekt: number }[] }>(
      "GET",
      "/api/projects/assigned",
    ),
  ]);
  const assignedIds = new Set(assigned.projects.map((p) => p.id_Projekt));

  return {
    projekti: led.projects.map((project) => ({
      id_Projekt: project.id_Projekt,
      naziv: project.naziv,
      stranka: project.stranka.naziv,
      status: project.status,
      datumZakljucka: project.datumZakljucka,
      dogovorjenaCena: project.dogovorjenaCena,
      lahkoVnasaUre: assignedIds.has(project.id_Projekt),
    })),
  };
}

// podrobnosti_projekta: podatki projekta in stroški (US-08)
export async function getProjectDetails(
  client: BackendClient,
  { idProjekt }: z.infer<typeof projectDetailsInput>,
) {
  // Najprej projekt, da je napaka za tuj ali neobstoječ projekt vedno napaka projekta
  const { project } = await client.request<{ project: Project }>(
    "GET",
    `/api/projects/${idProjekt}`,
  );
  const { costs } = await client.request<{ costs: unknown }>(
    "GET",
    `/api/projects/${idProjekt}/costs`,
  );

  return { projekt: project, stroski: costs };
}

// vnesi_ure: vnos ur za račun agenta; dodelitev in ostala pravila preveri backend
export async function addHours(
  client: BackendClient,
  input: z.infer<typeof addHoursInput>,
) {
  const { hour } = await client.request<{ hour: HourEntry }>(
    "POST",
    "/api/hours",
    {
      idProjekt: input.idProjekt,
      datum: input.datum,
      steviloUr: input.steviloUr,
    },
  );

  return { vnos: hour };
}

// pregled_ur: mesečna evidenca agenta s seštevki backenda (US-14)
export async function getMonthlyHours(
  client: BackendClient,
  { mesec }: z.infer<typeof monthlyHoursInput>,
) {
  const month = mesec ?? currentMonth();
  const { hours, summary } = await client.request<{
    hours: HourEntry[];
    summary: HoursSummary;
  }>("GET", `/api/hours?month=${month}`);

  return {
    mesec: month,
    vnosi: hours.map((hour) => ({
      datum: hour.datum,
      projekt: hour.projekt.naziv,
      id_Projekt: hour.projekt.id_Projekt,
      steviloUr: hour.steviloUr,
    })),
    sestevki: summary,
  };
}

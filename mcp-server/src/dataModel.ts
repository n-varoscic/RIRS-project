import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const dataModelUri = "buildmanager://podatkovni-model";

// Shema baze je vir resnice za tabele, ki v bazi dejansko obstajajo
const schemaPath = fileURLToPath(
  new URL("../../backend/prisma/schema.prisma", import.meta.url),
);

const rules = `# Podatkovni model BuildManager

Tabele v bazi: Zaposleni, Stranka, Projekt, Dodelitev, Ure. Tabel za material še ni (US-07).

Pravila, ki jih preverja backend:
- Vloge so ADMIN, PROJECT_MANAGER in WORKER. Račun agenta ima vlogo PROJECT_MANAGER.
- Projektni vodja vidi in ureja samo projekte, ki jih vodi (Projekt.idVodjaProjekta).
- Ure lahko vnese samo zaposleni, ki je dodeljen projektu (Dodelitev), in samo zase.
- En vnos ur ima več kot 0 in največ 24 ur. Datum je v obliki LLLL-MM-DD.
- Pri vnosu se shrani trenutna urna postavka zaposlenega (Ure.urnaPostavka), zato kasnejša sprememba postavke ne spremeni starih vnosov.
- Strošek dela projekta je vsota Ure.steviloUr × Ure.urnaPostavka vseh vnosov projekta. Strošek materiala je zaenkrat 0.
- Zneski so v EUR, datumi v API so nizi LLLL-MM-DD, polja v JSON so poimenovana kot v shemi (npr. id_Projekt, steviloUr).`;

export async function readDataModel(path = schemaPath) {
  const schema = await readFile(path, "utf8");
  return `${rules}\n\n## Shema (backend/prisma/schema.prisma)\n\n\`\`\`prisma\n${schema.trimEnd()}\n\`\`\`\n`;
}

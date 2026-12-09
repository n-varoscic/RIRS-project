import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";

import { BackendError, ConfigError, type BackendClient } from "./backendClient.js";
import { dataModelUri, readDataModel } from "./dataModel.js";
import {
  addHours,
  addHoursInput,
  getMonthlyHours,
  getProjectDetails,
  listProjects,
  monthlyHoursInput,
  projectDetailsInput,
} from "./tools.js";

// Rezultat orodja kot JSON besedilo; napake backenda in nastavitev kot napaka orodja
async function toToolResult(action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    const data = await action();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  } catch (error) {
    if (error instanceof BackendError || error instanceof ConfigError) {
      return { isError: true, content: [{ type: "text", text: error.describe() }] };
    }

    // Dnevnik gre na stderr, ker stdout uporablja protokol MCP
    console.error("Nepričakovana napaka v orodju MCP:", error);
    return {
      isError: true,
      content: [{ type: "text", text: "Nepričakovana napaka v MCP strežniku BuildManager." }],
    };
  }
}

export function createServer(client: BackendClient) {
  const server = new McpServer({ name: "buildmanager", version: "1.0.0" });

  server.registerTool(
    "seznam_projektov",
    {
      title: "Seznam projektov",
      description:
        "Vrne projekte BuildManager, ki jih vodi račun agenta: id, naziv, stranko, status, rok, dogovorjeno ceno in lahkoVnasaUre (ali je agent dodeljen projektu in lahko vnaša ure).",
      annotations: { readOnlyHint: true },
    },
    () => toToolResult(() => listProjects(client)),
  );

  server.registerTool(
    "podrobnosti_projekta",
    {
      title: "Podrobnosti projekta",
      description:
        "Vrne podatke projekta (opis, stranka, vodja, datuma, dogovorjena cena, status) in stroške: stroskiDela, stroskiMateriala, skupniStroski v EUR.",
      inputSchema: projectDetailsInput,
      annotations: { readOnlyHint: true },
    },
    (input) => toToolResult(() => getProjectDetails(client, input)),
  );

  server.registerTool(
    "vnesi_ure",
    {
      title: "Vnos delovnih ur",
      description:
        "Shrani vnos opravljenih ur za račun agenta na projekt, na katerega je dodeljen. Vnosa v aplikaciji ni mogoče urediti ali izbrisati, zato pred klicem preveri projekt, datum in število ur z uporabnikom.",
      inputSchema: addHoursInput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    (input) => toToolResult(() => addHours(client, input)),
  );

  server.registerTool(
    "pregled_ur",
    {
      title: "Mesečni pregled ur",
      description:
        "Vrne vnose ur računa agenta v izbranem mesecu (LLLL-MM, privzeto tekoči) ter seštevek ur po projektih in skupno, kot ga izračuna backend.",
      inputSchema: monthlyHoursInput,
      annotations: { readOnlyHint: true },
    },
    (input) => toToolResult(() => getMonthlyHours(client, input)),
  );

  server.registerResource(
    "podatkovni-model",
    dataModelUri,
    {
      title: "Podatkovni model BuildManager",
      description:
        "Tabele in polja baze (iz backend/prisma/schema.prisma) ter pravila za ure in stroške. Ne vsebuje podatkov iz baze.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: await readDataModel() }],
    }),
  );

  return server;
}

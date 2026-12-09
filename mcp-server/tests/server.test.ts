import { describe, expect, it } from "vitest";

import { dataModelUri } from "../src/dataModel";
import { backendResponds, connectToServer } from "./helpers";

describe("MCP strežnik: orodja in vir", () => {
  it("odjemalcu ponudi štiri orodja, bralna so označena kot samo za branje (SK-7)", async () => {
    backendResponds({});
    const mcp = await connectToServer();

    const { result } = await mcp.request("tools/list");
    const tools = result?.tools as { name: string; annotations?: { readOnlyHint?: boolean } }[];

    expect(tools.map((tool) => tool.name)).toEqual([
      "seznam_projektov",
      "podrobnosti_projekta",
      "vnesi_ure",
      "pregled_ur",
    ]);
    expect(tools.filter((tool) => tool.annotations?.readOnlyHint).map((tool) => tool.name)).toEqual([
      "seznam_projektov",
      "podrobnosti_projekta",
      "pregled_ur",
    ]);
  });

  it("odjemalcu ponudi vir s podatkovnim modelom (SK-7)", async () => {
    backendResponds({});
    const mcp = await connectToServer();

    const { result } = await mcp.request("resources/list");

    expect(result?.resources).toEqual([
      expect.objectContaining({ uri: dataModelUri, mimeType: "text/markdown" }),
    ]);
  });

  it("vir vsebuje pravila in tabele iz schema.prisma, ne pa podatkov iz baze (SK-4)", async () => {
    const fakeFetch = backendResponds({});
    const mcp = await connectToServer();

    const { result } = await mcp.request("resources/read", { uri: dataModelUri });
    const [contents] = result?.contents as { text: string }[];

    expect(contents.text).toContain("največ 24 ur");
    expect(contents.text).toContain("Tabel za material še ni");
    expect(contents.text).toContain("model Ure {");
    expect(contents.text).toContain("urnaPostavka");
    // Vir ne kliče backenda
    expect(fakeFetch).not.toHaveBeenCalled();
  });
});

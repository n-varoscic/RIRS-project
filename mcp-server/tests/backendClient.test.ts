import { describe, expect, it } from "vitest";

import { BackendClient, BackendError, ConfigError } from "../src/backendClient";
import { readConfig } from "../src/config";
import { backendResponds, config, routesCalled } from "./helpers";

const projects = { body: { projects: [] } };

describe("MCP strežnik: prijava računa agenta", () => {
  it("prvi zahtevek se prijavi, drugi uporabi isti žeton (SK-5)", async () => {
    const fakeFetch = backendResponds({ "GET /api/projects": projects });
    const client = new BackendClient(config);

    await client.request("GET", "/api/projects");
    await client.request("GET", "/api/projects");

    expect(routesCalled(fakeFetch)).toEqual([
      "POST /api/auth/login",
      "GET /api/projects",
      "GET /api/projects",
    ]);
    const headers = fakeFetch.mock.calls[2][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer zeton-1");
  });

  it("ob poteku seje (401) se enkrat ponovno prijavi in ponovi zahtevek (SK-5)", async () => {
    const fakeFetch = backendResponds({
      "GET /api/projects": [{ status: 401, body: { code: "UNAUTHORIZED" } }, projects],
    });
    const client = new BackendClient(config);

    await expect(client.request("GET", "/api/projects")).resolves.toEqual({ projects: [] });
    expect(routesCalled(fakeFetch)).toEqual([
      "POST /api/auth/login",
      "GET /api/projects",
      "POST /api/auth/login",
      "GET /api/projects",
    ]);
  });

  it("ob drugem 401 vrne napako in se ne prijavlja v nedogled (SK-5)", async () => {
    const fakeFetch = backendResponds({
      "GET /api/projects": { status: 401, body: { code: "UNAUTHORIZED", message: "Seja ni veljavna." } },
    });
    const client = new BackendClient(config);

    await expect(client.request("GET", "/api/projects")).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
    });
    expect(fakeFetch).toHaveBeenCalledTimes(4);
  });

  it("pred zahtevkom se ponovno prijavi, če je žeton že potekel (SK-5)", async () => {
    const fakeFetch = backendResponds({
      "POST /api/auth/login": { body: { accessToken: "zeton-1", expiresAt: 1 } },
      "GET /api/projects": projects,
    });
    const client = new BackendClient(config);

    await client.request("GET", "/api/projects");
    await client.request("GET", "/api/projects");

    expect(routesCalled(fakeFetch).filter((route) => route.includes("login"))).toHaveLength(2);
  });

  it("brez poverilnic vrne navodilo in backenda ne kliče (SK-5)", async () => {
    const fakeFetch = backendResponds({});
    const client = new BackendClient({ apiUrl: config.apiUrl });

    const error = await client.request("GET", "/api/projects").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConfigError);
    expect((error as ConfigError).describe()).toContain("BUILDMANAGER_EMAIL");
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("napaka pri prijavi pokaže sporočilo backenda, gesla pa ne (SK-5)", async () => {
    backendResponds({
      "POST /api/auth/login": {
        status: 401,
        body: { code: "INVALID_CREDENTIALS", message: "E-poštni naslov ali geslo ni pravilno." },
      },
    });
    const client = new BackendClient(config);

    const error = (await client.request("GET", "/api/projects").catch((e: unknown) => e)) as BackendError;

    expect(error.describe()).toBe("401 INVALID_CREDENTIALS: E-poštni naslov ali geslo ni pravilno.");
    expect(error.describe()).not.toContain(config.password);
  });

  it("nedosegljiv backend vrne jasno napako z naslovom (SK-5)", async () => {
    backendResponds({});
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const client = new BackendClient(config);

    const error = (await client.request("GET", "/api/projects").catch((e: unknown) => e)) as BackendError;

    expect(error.describe()).toBe(
      "BACKEND_UNAVAILABLE: Backend BuildManager ni dosegljiv na http://backend.test.",
    );
  });

  it("vsi klici gredo samo na nastavljeni naslov backenda (SK-6)", async () => {
    const fakeFetch = backendResponds({ "GET /api/projects": projects });
    const client = new BackendClient(config);

    await client.request("GET", "/api/projects");

    for (const [url] of fakeFetch.mock.calls) {
      expect(String(url).startsWith(`${config.apiUrl}/api/`)).toBe(true);
    }
  });

  it("brez nastavitev uporabi lokalni backend in odstrani poševnico na koncu", () => {
    expect(readConfig({})).toEqual({
      apiUrl: "http://localhost:3000",
      email: undefined,
      password: undefined,
    });
    expect(readConfig({ BUILDMANAGER_API_URL: "https://api.primer.si/" }).apiUrl).toBe(
      "https://api.primer.si",
    );
  });
});

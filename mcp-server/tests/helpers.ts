import { InMemoryTransport } from "@modelcontextprotocol/server";
import { vi } from "vitest";

import { BackendClient } from "../src/backendClient";
import type { Config } from "../src/config";
import { createServer } from "../src/server";

// Nastavitve računa agenta za teste; geslo se ne sme pojaviti v nobenem odgovoru
export const config: Config = {
  apiUrl: "http://backend.test",
  email: "agent@buildmanager.si",
  password: "skrivno-geslo-123",
};

type Answer = { status?: number; body: unknown };

// Lažen backend: odgovori glede na "METODA pot"; seznam odgovorov se porablja po vrsti
export function backendResponds(routes: Record<string, Answer | Answer[]>) {
  const queues = new Map(
    Object.entries(routes).map(([route, answer]) => [
      route,
      Array.isArray(answer) ? [...answer] : answer,
    ]),
  );

  const fakeFetch = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace(config.apiUrl, "");
    const route = `${init?.method ?? "GET"} ${path}`;
    let answer: Answer = { status: 404, body: { code: "NOT_FOUND", message: "Ni lažnega odgovora." } };

    if (route === "POST /api/auth/login" && !queues.has(route)) {
      answer = { body: { accessToken: "zeton-1", expiresAt: null } };
    }
    const queued = queues.get(route);
    if (Array.isArray(queued)) {
      answer = queued.length > 1 ? queued.shift()! : queued[0];
    } else if (queued) {
      answer = queued;
    }

    const status = answer.status ?? 200;
    return {
      ok: status < 400,
      status,
      json: async () => answer.body,
    } as Response;
  });

  vi.stubGlobal("fetch", fakeFetch);
  return fakeFetch;
}

// Klici lažnega backenda v obliki "METODA pot"
export function routesCalled(fakeFetch: ReturnType<typeof backendResponds>) {
  return fakeFetch.mock.calls.map(
    ([url, init]) => `${init?.method ?? "GET"} ${String(url).replace(config.apiUrl, "")}`,
  );
}

type RpcResponse = {
  id: number;
  result?: Record<string, unknown>;
  error?: { message: string };
};

// MCP odjemalec za teste: surov JSON-RPC prek povezave v pomnilniku
export async function connectToServer(serverConfig: Config = config) {
  const server = createServer(new BackendClient(serverConfig));
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const pending = new Map<number, (response: RpcResponse) => void>();
  let nextId = 1;

  clientSide.onmessage = (message) => {
    const response = message as RpcResponse;
    pending.get(response.id)?.(response);
    pending.delete(response.id);
  };

  await server.connect(serverSide);
  await clientSide.start();

  async function request(method: string, params: Record<string, unknown> = {}) {
    const id = nextId++;
    const response = new Promise<RpcResponse>((resolve) => pending.set(id, resolve));
    await clientSide.send({ jsonrpc: "2.0", id, method, params });
    return response;
  }

  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "testni-odjemalec", version: "1.0.0" },
  });
  await clientSide.send({ jsonrpc: "2.0", method: "notifications/initialized" });

  // Pokliče orodje in vrne besedilo odgovora ter ali je napaka
  async function callTool(name: string, args: Record<string, unknown> = {}) {
    const { result } = await request("tools/call", { name, arguments: args });
    const content = result?.content as { text: string }[];
    return { isError: result?.isError === true, text: content[0].text };
  }

  return { request, callTool, close: () => server.close() };
}

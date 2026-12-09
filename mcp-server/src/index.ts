#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { BackendClient } from "./backendClient.js";
import { loadEnvFile, readConfig } from "./config.js";
import { createServer } from "./server.js";

// Poverilnice računa agenta iz mcp-server/.env ali okolja; nikoli se ne izpišejo
loadEnvFile();
const client = new BackendClient(readConfig());

serveStdio(() => createServer(client), {
  // stdout je rezerviran za protokol MCP, zato napake samo na stderr
  onerror: (error) => console.error("Napaka povezave MCP:", error.message),
});

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Config = {
  apiUrl: string;
  email?: string;
  password?: string;
};

// mcp-server/.env, ne glede na mapo, iz katere je strežnik zagnan
const defaultEnvFile = fileURLToPath(new URL("../.env", import.meta.url));

// Prebere .env, če obstaja. Spremenljivke, ki so že v okolju, imajo prednost.
export function loadEnvFile(path = defaultEnvFile) {
  if (existsSync(path)) process.loadEnvFile(path);
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    apiUrl: (env.BUILDMANAGER_API_URL || "http://localhost:3000").replace(
      /\/+$/,
      "",
    ),
    email: env.BUILDMANAGER_EMAIL || undefined,
    password: env.BUILDMANAGER_PASSWORD || undefined,
  };
}

#!/usr/bin/env node
// PostToolUse hook za Edit/Write: po urejanju .ts, .tsx ali .mts datoteke zažene
// `eslint --fix` samo za to datoteko, v aplikaciji, ki ji datoteka pripada
// (backend, BuildManager ali katera koli mapa z lastnim eslint.config.*).
// Napake, ki jih ESLint ne popravi sam, vrne agentu (izhod 2), da jih popravi.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const filePath = input?.tool_input?.file_path;
if (typeof filePath !== "string" || !/\.(ts|tsx|mts)$/.test(filePath)) process.exit(0);

// macOS lahko šumnike v poteh zapiše na dva načina, zato poti poenotimo (NFC)
const projectDir = path.resolve(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd()).normalize("NFC");
const file = path.resolve(projectDir, filePath.normalize("NFC"));
if (!file.startsWith(projectDir + path.sep)) process.exit(0);

const configNames = ["eslint.config.js", "eslint.config.mjs", "eslint.config.cjs", "eslint.config.ts"];
let appDir = null;
for (let dir = path.dirname(file); dir.startsWith(projectDir); dir = path.dirname(dir)) {
  if (configNames.some((name) => existsSync(path.join(dir, name)))) {
    appDir = dir;
    break;
  }
  if (dir === projectDir) break;
}
if (!appDir) process.exit(0);

const eslint = path.join(appDir, "node_modules", ".bin", "eslint");
if (!existsSync(eslint)) {
  console.error(`ESLint v ${path.relative(projectDir, appDir)} ni nameščen; zaženi npm ci.`);
  process.exit(1);
}

const result = spawnSync(eslint, ["--fix", "--no-warn-ignored", file], { cwd: appDir, encoding: "utf8" });
if (result.status === 0) process.exit(0);

console.error(
  `ESLint je v ${path.relative(projectDir, file)} našel napake, ki jih ni mogel popraviti sam:\n` +
    `${result.stdout ?? ""}${result.stderr ?? ""}`,
);
process.exit(2);

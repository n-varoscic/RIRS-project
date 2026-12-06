#!/usr/bin/env node
// PreToolUse hook za Bash: pred vsakim ukazom preveri, ali je nevaren ali odpre .env datoteko.
// Izhod 2 ukaz blokira, besedilo na stderr pa dobi agent kot razlog.
// Pravila so opisana v AGENTS.md (Varnostne omejitve).
import { readFileSync } from "node:fs";
import path from "node:path";

let command = "";
try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  command = input?.tool_input?.command ?? "";
} catch {
  // Če vhoda ni mogoče prebrati, hook ukaza ne blokira (napako vidi uporabnik)
  console.error("guard-bash: vhoda hooka ni mogoče prebrati.");
  process.exit(1);
}

// Vsebina heredoca (<<EOF … EOF) je besedilo, ki se zapiše, ne ukaz, zato se ne preverja.
// Vrstica z <<EOF (npr. cat > .env <<EOF) se preveri.
function stripHeredocs(text) {
  const lines = text.split("\n");
  const kept = [];
  let delimiter = null;
  for (const line of lines) {
    if (delimiter) {
      if (line.trim() === delimiter) delimiter = null;
      continue;
    }
    kept.push(line);
    const match = line.match(/<<-?\s*(['"]?)(\w+)\1/);
    if (match) delimiter = match[2];
  }
  return kept.join("\n");
}

// Ukaz razdeli na posamezne ukaze: &&, ||, ;, |, nova vrstica, $( … ) in `…`
const segments = stripHeredocs(command)
  .split(/&&|\|\||[;|\n]|\$\(|`/)
  .map((segment) => segment.trim())
  .filter(Boolean);

function tokenize(segment) {
  const tokens = segment.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
  const cleaned = tokens.map((token) => token.replace(/^["']|["']$/g, ""));
  // Preskoči sudo in nastavitve spremenljivk pred ukazom (npr. DEBUG=1 npm test)
  while (cleaned.length && (cleaned[0] === "sudo" || /^\w+=/.test(cleaned[0]))) {
    cleaned.shift();
  }
  return cleaned;
}

// Kratke zastavice (-rf, -fr, -f) in dolge (--force)
function hasShortFlag(tokens, letter) {
  return tokens.some((t) => /^-[a-zA-Z]+$/.test(t) && t.includes(letter));
}

function isEnvFile(token) {
  // Odstrani preusmeritve in oklepaje okoli poti, npr. <.env ali $(cat .env)
  const name = path.basename(token.replace(/^[<>@(]+/, "").replace(/[)"';]+$/, ""));
  return /^\.env(\..+)?$/.test(name) && name !== ".env.example";
}

function gitSubcommand(tokens) {
  // git [-C pot] [-c ključ=vrednost] <ukaz>
  for (let i = 1; i < tokens.length; i += 1) {
    if (tokens[i] === "-C" || tokens[i] === "-c") {
      i += 1;
      continue;
    }
    if (!tokens[i].startsWith("-")) return { name: tokens[i], args: tokens.slice(i + 1) };
  }
  return { name: "", args: [] };
}

function check(tokens) {
  const program = path.basename(tokens[0] ?? "");
  const args = tokens.slice(1);

  if (program === "rm") {
    const recursive = hasShortFlag(args, "r") || hasShortFlag(args, "R") || args.includes("--recursive");
    const force = hasShortFlag(args, "f") || args.includes("--force");
    if (recursive && force) return "rm -rf (rekurzivno brisanje brez potrditve) je prepovedan";
  }

  let skipEnvCheck = ["ls", "test", "["].includes(program);

  if (program === "git") {
    const { name, args: gitArgs } = gitSubcommand(tokens);
    if (
      name === "push" &&
      (gitArgs.some((a) => a.startsWith("--force") || a.startsWith("+")) || hasShortFlag(gitArgs, "f"))
    ) {
      return "git push --force je prepovedan (prepiše zgodovino na GitHubu)";
    }
    if (name === "reset" && gitArgs.includes("--hard")) {
      return "git reset --hard je prepovedan (izbriše necommitane spremembe)";
    }
    if (name === "clean" && (hasShortFlag(gitArgs, "f") || gitArgs.includes("--force"))) {
      return "git clean -f je prepovedan (izbriše neverzionirane datoteke)";
    }
    // Sporočila commitov in oznak smejo omenjati .env
    if (["commit", "tag", "log", "show"].includes(name)) skipEnvCheck = true;
  }

  if (tokens.includes("prisma")) {
    const joined = tokens.join(" ");
    if (/\bmigrate reset\b/.test(joined)) return "prisma migrate reset je prepovedan (izbriše bazo)";
    if (/\bdb push\b/.test(joined) && /--force-reset|--accept-data-loss/.test(joined)) {
      return "prisma db push s --force-reset ali --accept-data-loss je prepovedan (izguba podatkov)";
    }
  }

  if (program === "printenv" || (program === "env" && args.length === 0)) {
    return "izpis vseh okoljskih spremenljivk je prepovedan (vsebujejo skrivnosti)";
  }

  if (!skipEnvCheck && tokens.some(isEnvFile)) {
    return "dostop do .env datotek je prepovedan (vsebujejo skrivnosti); uporabi .env.example";
  }

  return null;
}

for (const segment of segments) {
  const reason = check(tokenize(segment));
  if (reason) {
    console.error(
      `Ukaz je blokiral hook guard-bash: ${reason}. ` +
        "Glej AGENTS.md (Varnostne omejitve). Če je ukaz res potreben, naj ga uporabnik zažene sam.",
    );
    process.exit(2);
  }
}

process.exit(0);

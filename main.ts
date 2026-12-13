// Current Seam hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with the kit's buildDossier.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
// The output is deterministic: files are walked in code-unit order and no
// timestamps or random values are written anywhere.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

// The caps this bounty grades with: dossier text, screenshots, game tree.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function listFilesSorted(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(full);
    }
  };
  walk(root);
  return found;
}

// Copy one repository directory into the output directory, creating only
// directories inside the output. The output directory itself is never
// removed, renamed or recreated — the grader owns it.
function copyTreeIntoOutput(name: string): number {
  const sourceRoot = join(repoRoot, name);
  if (!existsSync(sourceRoot) || !statSync(sourceRoot).isDirectory()) {
    throw new Error(`missing ${name}/ directory beside main.ts`);
  }
  let copied = 0;
  for (const sourceFile of listFilesSorted(sourceRoot)) {
    const relativePath = relative(sourceRoot, sourceFile);
    const targetFile = join(outputDir, name, relativePath);
    const insideOutput = relative(outputDir, targetFile);
    if (insideOutput.startsWith(".." + sep) || insideOutput === "..") {
      throw new Error(`refusing to write outside the output directory: ${relativePath}`);
    }
    mkdirSync(dirname(targetFile), { recursive: true });
    copyFileSync(sourceFile, targetFile);
    copied += 1;
  }
  return copied;
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTreeIntoOutput("game");
  const screenshots = copyTreeIntoOutput("screenshots");
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(
    `current-seam: copied ${gameFiles} game files and ${screenshots} screenshots, ` +
    `wrote dossier.json (${dossier.length} bytes) to ${outputDir}`,
  );
}

main();

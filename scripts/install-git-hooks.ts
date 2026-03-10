#!/usr/bin/env bun
/**
 * Install git hooks so that:
 * - pre-commit: commit with @elizaos/core = publishCoreVersion (verified for publish)
 * - post-checkout: in monorepo, restore workspace:* for local dev
 *
 * Run from plugin dir: bun run scripts/install-git-hooks.ts
 * Uses git rev-parse to find .git (works when plugin is in monorepo or standalone).
 */
import { $ } from "bun";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";

const pluginDir = join(import.meta.dir, "..");
const gitDir = (await $`git -C "${pluginDir}" rev-parse --git-dir`.text()).trim();
const hooksDir = join(pluginDir, gitDir, "hooks");
const hooksSource = join(pluginDir, "scripts", "git-hooks");

await mkdir(hooksDir, { recursive: true });

for (const name of ["pre-commit", "post-checkout"]) {
  const src = join(hooksSource, name);
  const dest = join(hooksDir, name);
  const content = await Bun.file(src).text();
  await writeFile(dest, content, { mode: 0o755 });
  console.log(`Installed ${name} -> ${dest}`);
}
console.log("Git hooks installed. Pre-commit will use publishCoreVersion; post-checkout will restore workspace:* in monorepo.");

#!/usr/bin/env bun
/**
 * For standalone publish: replace workspace:* with a real @elizaos/core version
 * so installs work outside the monorepo. Run after syncing from monorepo or in
 * prepublishOnly. Use --restore to set back to workspace:* (e.g. after publish).
 *
 * Usage:
 *   bun run scripts/rewrite-core-version.ts           # set to publish version
 *   bun run scripts/rewrite-core-version.ts --restore # set back to workspace:*
 *
 * Version: from package.json "publishCoreVersion" or env CORE_VERSION or "1.7.2"
 */

const RESTORE = process.argv.includes("--restore");
const pkgPath = new URL("../package.json", import.meta.url);
const pkg = (await Bun.file(pkgPath).json()) as Record<string, unknown> & {
  dependencies?: Record<string, string>;
  publishCoreVersion?: string;
};
const coreVersion =
  process.env.CORE_VERSION ?? pkg.publishCoreVersion ?? "1.7.2";
const deps = pkg.dependencies ?? {};
const current = deps["@elizaos/core"];

if (RESTORE) {
  if (current !== coreVersion) {
    console.log(`@elizaos/core is "${current}", not "${coreVersion}", skipping restore`);
    process.exit(0);
  }
  deps["@elizaos/core"] = "workspace:*";
  console.log('Set @elizaos/core to "workspace:*"');
} else {
  if (current === coreVersion) {
    console.log(`@elizaos/core already "${coreVersion}"`);
    process.exit(0);
  }
  deps["@elizaos/core"] = coreVersion;
  console.log(`Set @elizaos/core to "${coreVersion}"`);
}

await Bun.write(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

// Fails when a package in an npm lock file carries a license outside the
// project's allow list. usage: node tools/npm-licenses.mjs <package-lock.json>
import { readFileSync } from "node:fs";

// Keep in step with deny.toml; fonts add OFL-1.1.
const ALLOWED = new Set([
  "MIT",
  "Apache-2.0",
  "BSD-3-Clause",
  "Apache-2.0 WITH LLVM-exception",
  "ISC",
  "MPL-2.0",
  "Unicode-3.0",
  "Zlib",
  "OFL-1.1",
  // Reached only through development tools; nothing with these ships.
  "BSD-2-Clause",
  "BlueOak-1.0.0",
]);

function isAllowed(expression) {
  const text = expression.trim().replace(/^\((.*)\)$/, "$1");
  if (text.includes(" OR ")) return text.split(" OR ").some(isAllowed);
  if (text.includes(" AND ")) return text.split(" AND ").every(isAllowed);
  return ALLOWED.has(text);
}

const lockPath = process.argv[2];
if (!lockPath) {
  console.error("usage: node tools/npm-licenses.mjs <package-lock.json>");
  process.exit(2);
}
const { packages } = JSON.parse(readFileSync(lockPath, "utf8"));
const rejected = Object.entries(packages)
  .filter(([path]) => path !== "")
  .filter(([, entry]) => typeof entry.license !== "string" || !isAllowed(entry.license))
  .map(([path, entry]) => `${path.replace(/^.*node_modules\//, "")}: ${entry.license ?? "no license field"}`);

if (rejected.length > 0) {
  console.error(`licenses outside the allow list (${rejected.length}):\n${rejected.join("\n")}`);
  process.exit(1);
}
console.log(`licenses ok (${Object.keys(packages).length - 1} packages)`);

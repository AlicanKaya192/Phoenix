// Writes the packages that come with Phoenix and their licenses, for its page about itself.
// usage: node tools/packages.mjs    (again whenever a lock file has changed)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WINDOW = join(ROOT, "apps", "desktop");
const TARGET = "x86_64-pc-windows-msvc";

/** Of the crates only what is built in, and not what builds or tests them. */
function crates(folder, ...more) {
  const tree = execFileSync(
    "cargo",
    ["tree", "--locked", "--offline", "--edges", "normal", "--prefix", "none", "--target", TARGET, "--format", "{p}|{l}", ...more],
    { cwd: folder, encoding: "utf8", maxBuffer: 1 << 26 },
  );
  return tree.split("\n").flatMap((line) => {
    // A crate of Phoenix's own is followed by its folder.
    const [, name, version, license] = /^(\S+) v(\S+)\|(.*?)(?: \(\*\))?\r?$/.exec(line) ?? [];
    return name ? [[name, version, license]] : [];
  });
}

function npm() {
  const { packages } = JSON.parse(readFileSync(join(WINDOW, "package-lock.json"), "utf8"));
  // Types are gone once the window is built.
  return Object.entries(packages)
    .filter(([path, { dev, optional }]) => path !== "" && !dev && !optional && !path.includes("@types/"))
    .map(([path, { version, license }]) => [path.replace(/^.*node_modules\//, ""), version, license]);
}

const all = [...crates(ROOT, "--workspace"), ...crates(join(WINDOW, "src-tauri")), ...npm()];
const unnamed = all.filter(([, , license]) => !license);
if (unnamed.length > 0) {
  console.error(`without a license: ${unnamed.map(([name]) => name).join(", ")}`);
  process.exit(1);
}
const lines = all.map(([name, version, license]) =>
  // Older crates write "MIT/Apache-2.0".
  JSON.stringify([name, version, license.replace(/\s*\/\s*/g, " OR ")]),
);
const once = [...new Set(lines)].sort((a, b) => a.localeCompare(b, "en"));
writeFileSync(join(WINDOW, "src", "hakkinda", "paketler.json"), `[\n  ${once.join(",\n  ")}\n]\n`);
console.log(`${once.length} packages`);

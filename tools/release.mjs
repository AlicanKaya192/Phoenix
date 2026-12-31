// Writes what Phoenix asks when it looks for a newer version of itself: which
// one is the newest, where its packages are, and what each has to be.
//
//   node tools/release.mjs <version> <folder with the packages> <notes file>
//
// `latest.json` lands in that folder.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PACKAGES = "https://github.com/AlicanKaya192/Phoenix/releases/download";
/**
 * The package an update consists of, by the system it is for. Windows has to be there; another
 * system without one is not named, and hears of no newer version.
 */
const UPDATES = {
  "windows-x86_64": /_x64-setup\.exe$/,
  "linux-x86_64": /_amd64\.AppImage$/,
  "darwin-aarch64": /\.app\.tar\.gz$/,
};
const PHONE = /_android\.apk$/;

const [version, folder, notesFile] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version ?? "") || !folder || !notesFile) {
  console.error("node tools/release.mjs <version> <folder> <notes file>");
  process.exit(1);
}

const files = readdirSync(folder);

function only(pattern) {
  const found = files.filter((file) => pattern.test(file));
  if (found.length !== 1) {
    throw new Error(`${pattern} fits ${found.length} files instead of one`);
  }
  return found[0];
}

const url = (file) => `${PACKAGES}/v${version}/${encodeURIComponent(file)}`;

const there = Object.entries(UPDATES).filter(
  ([system, pattern]) => system.startsWith("windows") || files.some((file) => pattern.test(file)),
);
const platforms = Object.fromEntries(
  there.map(([system, pattern]) => {
    const file = only(pattern);
    const signature = readFileSync(join(folder, `${file}.sig`), "utf8").trim();
    return [system, { url: url(file), signature }];
  }),
);
const app = join(folder, only(PHONE));
const phone = {
  url: url(only(PHONE)),
  size: statSync(app).size,
  sha256: createHash("sha256").update(readFileSync(app)).digest("hex"),
};
const latest = {
  version,
  notes: readFileSync(notesFile, "utf8").trim(),
  pub_date: new Date().toISOString(),
  platforms,
  phone,
};
writeFileSync(join(folder, "latest.json"), `${JSON.stringify(latest, null, 2)}\n`);

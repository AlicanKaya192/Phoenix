// Builds what a user installs: every program of Phoenix's for release, then
// the system's own package around them.
//
//   node tools/installer.mjs [--voices <folder>]
//
// The package lands in apps/desktop/src-tauri/target/release/bundle. On
// Windows, Tauri fetches NSIS from github.com the first time. With `--voices`
// there is a second installer on Windows that brings what Phoenix hears and
// speaks with; the folder holds those files, and what is missing is fetched
// into it. With TAURI_SIGNING_PRIVATE_KEY set, what an update consists of is
// signed too.
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { collect, voiceHooks, voices } from "./voices.mjs";

/** Beside the window; the core and the shell look for them there. */
const PROGRAMS = ["phoenixd", "phoenix-broker", "phoenix-ear", "phoenix-voice"];
const PACKAGES = { win32: "nsis", darwin: "app,dmg", linux: "appimage" };

const root = resolve(fileURLToPath(import.meta.url), "../..");
const desktop = join(root, "apps/desktop");
const shell = join(desktop, "src-tauri");
const suffix = process.platform === "win32" ? ".exe" : "";

function run(program, args, options) {
  const { status, error } = spawnSync(program, args, { stdio: "inherit", ...options });
  if (error || status !== 0) {
    console.error(`${program} ${args.join(" ")}: ${error?.message ?? `exit code ${status}`}`);
    process.exit(1);
  }
}

function said(program, args) {
  const { stdout, status, error } = spawnSync(program, args, { cwd: root, encoding: "utf8" });
  if (error || status !== 0) {
    throw error ?? new Error(`${program} ended with ${status}`);
  }
  return stdout;
}

const { values: asked } = parseArgs({ options: { voices: { type: "string" } } });
const packages = PACKAGES[process.platform];
if (!packages) {
  console.error(`Phoenix has no package for ${process.platform}.`);
  process.exit(1);
}

const models = asked.voices && process.platform === "win32" ? voices(shell) : [];
const voiceFolder = resolve(asked.voices ?? ".");
await collect(models, voiceFolder);

const cargo = PROGRAMS.flatMap((name) => ["-p", name]);
run("cargo", ["build", "--release", "--locked", "--bins", ...cargo], { cwd: root });

// Tauri takes them under the name of the system they were built for.
const system = said("rustc", ["-vV"]).match(/^host: (.+)$/m)[1].trim();
const { target_directory: built } = JSON.parse(
  said("cargo", ["metadata", "--format-version", "1", "--no-deps"]),
);
const binaries = join(shell, "binaries");
mkdirSync(binaries, { recursive: true });
for (const name of PROGRAMS) {
  copyFileSync(
    join(built, "release", `${name}${suffix}`),
    join(binaries, `${name}-${system}${suffix}`),
  );
}

// The shell is a workspace of its own and builds into its own folder.
const { CARGO_TARGET_DIR: _, ...environment } = process.env;
const tauri = join(desktop, "node_modules/@tauri-apps/cli/tauri.js");
function build(command, bundle) {
  const configs = [join(shell, "tauri.bundle.conf.json"), JSON.stringify({ bundle })];
  const given = configs.flatMap((config) => ["--config", config]);
  run(process.execPath, [tauri, command, "--ci", ...given, "--bundles", packages], {
    cwd: desktop,
    env: environment,
  });
}

const isSigned = Boolean(process.env.TAURI_SIGNING_PRIVATE_KEY);
build("build", { createUpdaterArtifacts: isSigned });

if (models.length > 0) {
  // Both have the same name to Tauri, so the first one steps aside meanwhile.
  const folder = join(shell, "target/release/bundle/nsis");
  const { version } = JSON.parse(readFileSync(join(shell, "tauri.conf.json"), "utf8"));
  const name = readdirSync(folder).find(
    (it) => it.includes(`_${version}_`) && it.endsWith("-setup.exe") && !it.includes("voices"),
  );
  const whole = join(folder, name);
  renameSync(whole, `${whole}.first`);
  const hooks = join(shell, "target/installer-voices.nsh");
  const own = readFileSync(join(shell, "installer.nsh"), "utf8");
  writeFileSync(hooks, voiceHooks(own, models, voiceFolder));
  // The models do not get smaller, and packing them takes minutes.
  const nsis = { installerHooks: hooks, compression: "none" };
  build("bundle", { createUpdaterArtifacts: false, windows: { nsis } });
  renameSync(whole, join(folder, name.replace("-setup.exe", "-with-voices-setup.exe")));
  renameSync(`${whole}.first`, whole);
}

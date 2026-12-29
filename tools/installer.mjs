// Builds what a user installs: every program of Phoenix's for release, then
// the system's own package around them.
//
//   node tools/installer.mjs
//
// The package lands in apps/desktop/src-tauri/target/release/bundle. On
// Windows, Tauri fetches NSIS from github.com the first time.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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

const packages = PACKAGES[process.platform];
if (!packages) {
  console.error(`Phoenix has no package for ${process.platform}.`);
  process.exit(1);
}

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
const config = join(shell, "tauri.bundle.conf.json");
run(process.execPath, [tauri, "build", "--ci", "--config", config, "--bundles", packages], {
  cwd: desktop,
  env: environment,
});

// The models Phoenix hears and speaks with, for the installer that brings them.
// What they are, the shell's own list says; those for a graphics card stay out,
// as Phoenix fetches them where there is one.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";

const FOLDERS = { HEARING: "hearing", SPEAKING: "speaking", SPEAKING_TURKISH: "speaking" };

/** The models as `speech_files.rs` names them, each with its place below the speech folder. */
export function voices(shell) {
  const source = readFileSync(join(shell, "src/speech_files.rs"), "utf8");
  const addresses = Object.fromEntries(
    [...source.matchAll(/^const (\w+): &str = "(https:[^"]+)";/gm)].map((it) => it.slice(1)),
  );
  const listed = [
    ...source
      .slice(0, source.indexOf("#[cfg(test)]"))
      .matchAll(/model\(\s*(\w+),\s*"([^"]+)",\s*([\d_]+),\s*"([0-9a-f]{64})",?\s*\)/g),
  ];
  const found = listed
    .filter(([, from]) => FOLDERS[from])
    .map(([, from, name, bytes, sha256]) => ({
      address: addresses[from] + name,
      place: `${FOLDERS[from]}/${name}`,
      bytes: Number(bytes.replaceAll("_", "")),
      sha256,
    }));
  if (found.length === 0) {
    throw new Error("speech_files.rs names no models any more");
  }
  return found;
}

const size = (file) => statSync(file, { throwIfNoEntry: false })?.size;

async function hash(file) {
  const sum = createHash("sha256");
  await pipeline(createReadStream(file), sum);
  return sum.digest("hex");
}

/** Fetches what is missing in the folder, and stops at what is not as it should be. */
export async function collect(models, folder) {
  for (const { address, place, bytes, sha256 } of models) {
    const file = join(folder, place);
    if (size(file) !== bytes) {
      mkdirSync(dirname(file), { recursive: true });
      const part = `${file}.part`;
      const { status } = spawnSync(
        "curl",
        ["--disable", "--silent", "--show-error", "--location", "--fail", "--retry", "3"]
          .concat(["--proto", "=https", "--proto-redir", "=https"])
          .concat(["--max-filesize", String(bytes), "--output", part, "--", address]),
        { stdio: "inherit" },
      );
      if (status !== 0) {
        throw new Error(`${place} could not be fetched`);
      }
      renameSync(part, file);
    }
    if ((await hash(file)) !== sha256) {
      throw new Error(`${file} is not the file that speech_files.rs names`);
    }
  }
}

/** What the installer does with them: the hooks it has either way, and the files. */
export function voiceHooks(hooks, models, folder) {
  const files = models.flatMap(({ place }) => {
    const parts = place.split("/");
    const name = parts.pop();
    const from = join(folder, place).replaceAll("/", "\\");
    return [
      `  SetOutPath "$APPDATA\\\${BUNDLEID}\\speech\\${parts.join("\\")}"`,
      `  File "/oname=${name}" "${from}"`,
    ];
  });
  const after = "!macro NSIS_HOOK_POSTINSTALL";
  const [before, own, more] = hooks.split(after);
  if (own === undefined || more !== undefined) {
    throw new Error("installer.nsh has to have one macro for what comes after the files");
  }
  return [before + after, ...files, `  SetOutPath "$INSTDIR"${own}`].join("\r\n");
}

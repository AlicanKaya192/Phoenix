import type { SimgeAdi } from "../ortak/Simge";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";

/** Claude's shell tool and Codex's command item. */
const KOMUT_ARACLARI = new Set(["Bash", "commandExecution"]);

// The input field that best says what a call touches, in order of preference.
const HEDEF_ALANLARI = ["command", "file_path", "notebook_path", "path", "pattern", "url", "query"];

const SIMGE: Record<string, SimgeAdi> = {
  Bash: "term",
  Edit: "edit",
  MultiEdit: "edit",
  NotebookEdit: "edit",
  Write: "edit",
  Grep: "search",
  Glob: "search",
  WebFetch: "globe",
  WebSearch: "globe",
  commandExecution: "term",
  fileChange: "edit",
};

export function komutMu(arac: string): boolean {
  return KOMUT_ARACLARI.has(arac);
}

/** The files a Codex file change touches, as its `changes` list names them. */
function degisenDosyalar(degisiklikler: JsonValue): string[] {
  if (!Array.isArray(degisiklikler)) {
    return [];
  }
  return degisiklikler.flatMap((degisiklik) => {
    const yol =
      typeof degisiklik === "object" && degisiklik !== null && !Array.isArray(degisiklik)
        ? degisiklik.path
        : undefined;
    return typeof yol === "string" && yol !== "" ? [yol] : [];
  });
}

/** What a call works on: the command, the file or the pattern; the tool's name otherwise. */
export function aracHedefi(arac: string, girdi: JsonValue): string {
  if (typeof girdi !== "object" || girdi === null || Array.isArray(girdi)) {
    return arac;
  }
  for (const alan of HEDEF_ALANLARI) {
    const deger = girdi[alan];
    if (typeof deger === "string" && deger !== "") {
      return deger;
    }
  }
  const dosyalar = degisenDosyalar(girdi.changes ?? null);
  return dosyalar.length > 0 ? dosyalar.join(", ") : arac;
}

export function aracSimgesi(arac: string): SimgeAdi {
  return SIMGE[arac] ?? "file";
}

/**
 * What "do not ask again" would cover: the program a command runs, as in
 * the design's "pytest", or the tool itself.
 */
export function sormaKonusu(arac: string, girdi: JsonValue): string {
  if (!komutMu(arac)) {
    return arac;
  }
  return aracHedefi(arac, girdi).trim().split(/\s+/)[0] || arac;
}

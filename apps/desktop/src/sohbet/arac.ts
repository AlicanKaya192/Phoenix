import { createContext } from "react";
import { TARAYICI_ARACI, tarayiciAdimi } from "../ajanTarayicisi/adim";
import { BILGISAYAR_ARACI } from "../bilgisayar/adim";
import type { SimgeAdi } from "../ortak/Simge";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { TELEFON_ARACI, telefonAdimi } from "../telefonIsi/adim";

/** The shell tools of Claude and Gemini, and Codex's command item. */
const KOMUT_ARACLARI = new Set(["Bash", "PowerShell", "commandExecution"]);

// The input field that best says what a call touches, in order of preference.
const HEDEF_ALANLARI = ["command", "file_path", "notebook_path", "path", "pattern", "url", "query"];

/** Phoenix's own tool with which an agent looks through what is remembered. */
export const HAFIZA_ARAMASI = "mcp__phoenix__search_memory";

/** The one with which it looks through the project's other sessions. */
export const ONCEKI_ARAMASI = "mcp__phoenix__search_past_sessions";

/** Phoenix's own tools for the project's room. */
export const ODAYA_YAZMA = "mcp__phoenix__room_post";
export const ODAYI_OKUMA = "mcp__phoenix__room_read";
export const ODAYA_NOT = "mcp__phoenix__room_note";
export const ODADA_SORMA = "mcp__phoenix__room_ask";
export const ODADA_BEKLEME = "mcp__phoenix__room_wait";

/** Phoenix's own tools for the chat's threads. */
export const KOL_BASLATMA = "mcp__phoenix__start_thread";
export const KOLLARA_BAKMA = "mcp__phoenix__read_threads";

/** Phoenix's own tools for the documents beside the chat. */
export const BELGE_YAZMA = "mcp__phoenix__write_document";
export const BELGEYE_BAKMA = "mcp__phoenix__read_document";

/** Phoenix's own tool with which an agent writes a note. */
const VAULT_YAZMA = "mcp__phoenix__vault_write";

const SIMGE: Record<string, SimgeAdi> = {
  Bash: "term",
  PowerShell: "term",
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
  mcp__phoenix__vault_search: "search",
  mcp__phoenix__vault_read: "note",
  mcp__phoenix__propose_memory: "hafiza",
  [HAFIZA_ARAMASI]: "hafiza",
  [ONCEKI_ARAMASI]: "chat",
  [VAULT_YAZMA]: "note",
  [ODAYA_YAZMA]: "ekip",
  [ODAYI_OKUMA]: "ekip",
  [ODAYA_NOT]: "ekip",
  [ODADA_SORMA]: "ekip",
  [ODADA_BEKLEME]: "ekip",
  [BILGISAYAR_ARACI]: "monitor",
  [TARAYICI_ARACI]: "globe",
  [TELEFON_ARACI]: "phone",
  [KOL_BASLATMA]: "branch",
  [KOLLARA_BAKMA]: "branch",
  [BELGE_YAZMA]: "file",
  [BELGEYE_BAKMA]: "file",
};

/** The message an agent asks to write in the room; `null` for every other call. */
export function odaMesaji(arac: string, girdi: JsonValue): { kime: string; metin: string } | null {
  if (arac !== ODAYA_YAZMA || typeof girdi !== "object" || girdi === null || Array.isArray(girdi)) {
    return null;
  }
  const { to: kime, text: metin } = girdi;
  return {
    kime: typeof kime === "string" ? kime : "",
    metin: typeof metin === "string" ? metin : "",
  };
}

/** The note an agent asks to write; `null` for every other call. */
export function yazilacakNot(arac: string, girdi: JsonValue): string | null {
  const metin =
    arac === VAULT_YAZMA && typeof girdi === "object" && girdi !== null && !Array.isArray(girdi)
      ? girdi.text
      : undefined;
  return typeof metin === "string" ? metin : null;
}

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
  const gezinme = tarayiciAdimi(arac, girdi);
  if (gezinme !== null && gezinme.adres === null) {
    const { site, oge, metin } = gezinme;
    return [site, oge, metin].filter((parca) => parca !== null).join(" · ") || arac;
  }
  const telefonda = telefonAdimi(arac, girdi);
  if (telefonda !== null) {
    const { uygulama, oge, metin } = telefonda;
    return [uygulama, oge, metin].filter((parca) => parca !== null).join(" · ") || arac;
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

/** Whether the tool is one that writes files; a command may do it too, unseen. */
export function dosyaYazarMi(arac: string): boolean {
  return SIMGE[arac] === "edit";
}

/** The folder the session works in; `null` where it is not known. */
export const KlasorBaglami = createContext<string | null>(null);

const YOL_AYIRACI = /[\\/]+/;

/** A path inside the session's folder as the project names it; anything else as it is. */
export function goreliYol(hedef: string, klasor: string | null): string {
  if (!klasor) {
    return hedef;
  }
  const parcalar = hedef.split(YOL_AYIRACI);
  const on = klasor.split(YOL_AYIRACI).filter((parca, sira) => parca !== "" || sira === 0);
  // Windows writes one folder in more than one letter case.
  const icinde = on.every((parca, sira) => parcalar[sira]?.toLowerCase() === parca.toLowerCase());
  return icinde && parcalar.length > on.length ? parcalar.slice(on.length).join("/") : hedef;
}

export function aracSimgesi(arac: string): SimgeAdi {
  return SIMGE[arac] ?? "file";
}

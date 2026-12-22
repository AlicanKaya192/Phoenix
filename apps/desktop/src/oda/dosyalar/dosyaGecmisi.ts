import type { AjanTuru } from "../../ortak/ajanlar";
import { windowsYoluMu } from "../../ortak/projeKlasoru";
import type { SimgeAdi } from "../../ortak/Simge";
import type { ChangedFile } from "../../protokol/uretilen/ChangedFile";
import type { Event } from "../../protokol/uretilen/Event";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import { aracSimgesi } from "../../sohbet/arac";
import {
  aracDosyalari,
  aracEylemi,
  type Eylem,
  type OturumOlaylari,
  oturumKimi,
} from "../odaDurumu";

/** One time an agent's tool read or changed a file. */
export interface DosyaIzi {
  kimlik: string;
  anMs: number;
  ajan: AjanTuru;
  /** The name of the user's agent definition; `null` for a plain agent. */
  ad: string | null;
  eylem: Eylem;
  simge: SimgeAdi;
}

export type IzBul = (dosya: Pick<ChangedFile, "path" | "old_path">) => readonly DosyaIzi[];

/** Programs written in Rust, such as Codex, may put this before a Windows path. */
const UZUN_YOL_ONEKI = "\\\\?\\";
const WINDOWS_MUTLAK = /^([a-z]:)?[\\/]/i;
const DEGISTIREN_EYLEMLER: readonly Eylem[] = ["duzenledi", "yazdi"];

function yolParcalari(yol: string, windows: boolean): string[] {
  const parcalar: string[] = [];
  // macOS may write an accented letter as two characters.
  for (const parca of (windows ? yol.replaceAll("\\", "/") : yol).normalize("NFC").split("/")) {
    if (parca === "..") {
      parcalar.pop();
    } else if (parca !== "" && parca !== ".") {
      parcalar.push(parca);
    }
  }
  return parcalar;
}

/**
 * A path a tool was given, as the core lists the files of a repository: below
 * `kok`, with `/` between folders. `null` when it is not in there.
 */
export function kokeGore(yol: string, cwd: string, kok: string): string | null {
  const windows = windowsYoluMu(kok);
  const duz = windows && yol.startsWith(UZUN_YOL_ONEKI) ? yol.slice(UZUN_YOL_ONEKI.length) : yol;
  const mutlak = windows ? WINDOWS_MUTLAK.test(duz) : duz.startsWith("/");
  const dosya = yolParcalari(mutlak ? duz : `${cwd}/${duz}`, windows);
  const kokParcalari = yolParcalari(kok, windows);
  const icinde =
    dosya.length > kokParcalari.length &&
    kokParcalari.every((parca, sira) => {
      const karsisi = dosya[sira] ?? "";
      return windows ? parca.toLowerCase() === karsisi.toLowerCase() : parca === karsisi;
    });
  return icinde ? dosya.slice(kokParcalari.length).join("/") : null;
}

/**
 * Finds what the agents did with a file of the repository at `kok`, the latest
 * first. Only finished calls that name the file count: what a command changes
 * is not in its words, and a refused edit never happened.
 */
export function dosyaIzleri(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
  kok: string,
): IzBul {
  const anahtar = (yol: string) => {
    const birlesik = yol.normalize("NFC");
    return windowsYoluMu(kok) ? birlesik.toLowerCase() : birlesik;
  };
  const izler = new Map<string, DosyaIzi[]>();
  for (const [oturum, kayit] of olaylar) {
    const { ajan, ad, klasor } = oturumKimi(oturum, oturumlar, kayit);
    if (ajan === null || klasor === null) {
      continue;
    }
    for (const { iz, yollar } of dokunuslar(kayit)) {
      for (const yol of yollar) {
        const dosya = kokeGore(yol, klasor, kok);
        if (dosya !== null) {
          const dosyaninIzleri = izler.get(anahtar(dosya)) ?? [];
          dosyaninIzleri.push({ ...iz, ajan, ad });
          izler.set(anahtar(dosya), dosyaninIzleri);
        }
      }
    }
  }
  return ({ path, old_path }) =>
    [path, old_path]
      .flatMap((yol) => (yol === null ? [] : (izler.get(anahtar(yol)) ?? [])))
      .sort((a, b) => b.anMs - a.anMs);
}

interface Dokunus {
  iz: Omit<DosyaIzi, "ajan" | "ad">;
  yollar: string[];
}

function dokunuslar(kayit: readonly Event[]): Dokunus[] {
  const acikAraclar = new Map<string, Extract<Event, { type: "tool_started" }>>();
  const bulunan: Dokunus[] = [];
  for (const olay of kayit) {
    if (olay.type === "tool_started") {
      acikAraclar.set(olay.tool_use_id, olay);
    } else if (olay.type === "tool_finished" && !olay.is_error) {
      const arac = acikAraclar.get(olay.tool_use_id);
      const yollar = arac ? aracDosyalari(arac.input) : [];
      if (arac && yollar.length > 0) {
        const iz = {
          kimlik: `${olay.session_id}:${olay.seq}`,
          anMs: olay.at_ms,
          eylem: aracEylemi(arac.tool),
          simge: aracSimgesi(arac.tool),
        };
        bulunan.push({ iz, yollar });
      }
    }
  }
  return bulunan;
}

/** Whose change of the file is the last one known. */
export function degistiren(izler: readonly DosyaIzi[]): DosyaIzi | null {
  return izler.find(({ eylem }) => DEGISTIREN_EYLEMLER.includes(eylem)) ?? null;
}

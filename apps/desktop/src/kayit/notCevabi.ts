import type { NoteAnswer } from "../protokol/uretilen/NoteAnswer";
import type { NoteStyle } from "../protokol/uretilen/NoteStyle";
import type { KayitMetinleri } from "./metinler/tr";

/** The words and the clock a chat's note is written by. */
export function notBicimi(m: KayitMetinleri, simdi: Date): NoteStyle {
  return {
    folder: m.klasor,
    user: m.sen,
    files: m.dosyalar,
    utc_offset_minutes: -simdi.getTimezoneOffset(),
  };
}

/** The user's answer as the core takes it. */
export function notCevabi(kaydedilsin: boolean, m: KayitMetinleri, simdi: Date): NoteAnswer {
  return kaydedilsin ? { answer: "yes", style: notBicimi(m, simdi) } : { answer: "no" };
}

import type { NoteAnswer } from "../protokol/uretilen/NoteAnswer";
import type { KayitMetinleri } from "./metinler/tr";

/** The user's answer as the core takes it, with the words and the clock its note is written by. */
export function notCevabi(kaydedilsin: boolean, m: KayitMetinleri, simdi: Date): NoteAnswer {
  if (!kaydedilsin) {
    return { answer: "no" };
  }
  return {
    answer: "yes",
    style: {
      folder: m.klasor,
      user: m.sen,
      files: m.dosyalar,
      utc_offset_minutes: -simdi.getTimezoneOffset(),
    },
  };
}

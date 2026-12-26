import type { TerminalMetinleri } from "./tr";

export const en: TerminalMetinleri = {
  terminal: "Terminal",
  yeni: "New terminal",
  sekmeyiKapat: (ad) => `Close the terminal ${ad}`,
  kapat: "Close the terminal",
  yukseklik: "Height of the terminal",
  gormez: "Agents can neither see nor type in this terminal",
  uzaktanAcilmaz:
    "Works from this window only, never from a phone or another computer. Phoenix gives the terminal none of its keys.",
  aciliyor: "Opening the terminal…",
  acilamadi: "The terminal could not be opened.",
  secili: (satir) => (satir === 1 ? "1 line selected" : `${satir} lines selected`),
  maskelenir: "What looks like a secret is masked first.",
  sohbetYok: "Open a chat you can write in to add it.",
  cokUzun: "The selection is too long. Select less.",
  dolu: "Your message has no room left. Remove a quote first.",
  vazgec: "Cancel",
  mesajaEkle: "Add to message",
  eklendi: (gizlenen) =>
    gizlenen === 0
      ? "Added to your message."
      : `Added to your message. Masked ${gizlenen} ${gizlenen === 1 ? "value" : "values"} that looked secret.`,
  eklenemedi: "It could not be added to your message.",
  kapatilsinMi: "Close the terminal?",
  calisiyor: "A program is still running in it:",
  durdur: "Stop the program and close",
  gizle: "Hide the panel, let the program run",
  uygula: "Apply",
};

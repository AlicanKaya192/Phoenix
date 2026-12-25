import type { KolMetinleri } from "./tr";

export const en: KolMetinleri = {
  ac: "Open the thread",
  kapat: "Close the thread",
  durdur: "Stop the thread",
  gorev: "The work the chat gave it",
  cevapGeldi: (b) => `“${b}” has answered`,
  surenler: (n) => (n === 1 ? "1 thread at work" : `${n} threads at work`),
  hepsi: "The threads of this chat",
  panel: (b) => `Thread: ${b}`,
  yaz: "Write to this thread",
  gonder: "Send",
  gitmedi: "The message did not reach the thread. Try again.",
  arac: { basladi: "Started a thread", bakti: "Looked at the threads" },
  haller: {
    calisiyor: "Working",
    onay: "Waiting for approval",
    sira: "Waiting in line",
    askida: "Suspended",
    bitti: "Done",
    hata: "Failed",
    durduruldu: "Stopped",
  },
};

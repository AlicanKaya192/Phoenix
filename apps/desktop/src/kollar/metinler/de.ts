import type { KolMetinleri } from "./tr";

export const de: KolMetinleri = {
  ac: "Thread öffnen",
  kapat: "Thread schließen",
  durdur: "Thread anhalten",
  gorev: "Aufgabe aus dem Chat",
  cevapGeldi: (b) => `„${b}“ hat geantwortet`,
  surenler: (n) => (n === 1 ? "1 Thread arbeitet" : `${n} Threads arbeiten`),
  hepsi: "Threads dieses Chats",
  panel: (b) => `Thread: ${b}`,
  yaz: "An diesen Thread schreiben",
  gonder: "Senden",
  gitmedi: "Die Nachricht hat den Thread nicht erreicht. Versuch es noch einmal.",
  arac: { basladi: "Hat einen Thread gestartet", bakti: "Hat nach den Threads gesehen" },
  haller: {
    calisiyor: "Arbeitet",
    onay: "Wartet auf Freigabe",
    sira: "Wartet auf Platz",
    askida: "Pausiert",
    bitti: "Fertig",
    hata: "Fehlgeschlagen",
    durduruldu: "Angehalten",
  },
};

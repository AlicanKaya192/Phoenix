import type { KopmaMetinleri } from "./tr";

export const de: KopmaMetinleri = {
  kapandi: (ad: string) => `Der Prozess von ${ad} wurde unerwartet beendet`,
  yenidenBaglandi: (sayi: number) =>
    `Wieder verbunden · Aufzeichnung vollständig, ${sayi} Ereignisse`,
  yaridaKaldi: "abgebrochen",
  baslik: (sayi: number) =>
    sayi === 1
      ? "Ein Werkzeugaufruf wurde abgebrochen"
      : `${sayi} Werkzeugaufrufe wurden abgebrochen`,
  seninKararin: (ad: string) => `${ad} · deine Entscheidung`,
  aciklama: (sayi: number) =>
    sayi === 1
      ? "Dieser Aufruf lief, als der Prozess endete; wie weit er kam, ist nicht bekannt. Phoenix führt abgebrochene Aufrufe nie von selbst erneut aus."
      : "Diese Aufrufe liefen, als der Prozess endete; wie weit sie kamen, ist nicht bekannt. Phoenix führt abgebrochene Aufrufe nie von selbst erneut aus.",
  yenidenCalistir: "Erneut ausführen",
  baskaSoyle: "Nein, nicht ausführen; ich schreibe, was zu tun ist",
  yinelendi: "erneut angefordert",
  yinelenmedi: "nicht erneut ausgeführt",
  surdurulemedi: (ad: string) =>
    `Die ${ad}-Sitzung kann nicht an der alten Stelle fortgesetzt werden`,
  surdurulemediAciklama:
    "Phoenix konnte sich in diesem Zug nicht wieder verbinden. Der Chat ist noch aufgezeichnet, nichts wurde gelöscht. Wenn du eine neue Nachricht schreibst, versucht Phoenix es noch einmal.",
  yeniOturum: "Neue Sitzung starten",
};

import type { CanliMetinleri } from "./tr";

export const de: CanliMetinleri = {
  ad: "Code und Ergebnis live",
  kod: "Code",
  sonuc: "Ergebnis",
  gizle: "Ausblenden",
  onceki: "Vorherige",
  sonraki: "Nächste",
  kodYok: "Sobald der Agent eine Datei schreibt, erscheint der Code hier.",
  sonucYok:
    "Sobald der Agent einen Befehl ausführt, erscheint das Ergebnis hier. Die Werte eines Trainings werden als Linien gezeichnet.",
  calisiyor: "Läuft…",
  ciktiYok: "Ohne Ausgabe beendet.",
  olcum: (ad, sayi) => `${ad}, ${sayi} Werte`,
};

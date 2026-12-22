import type { YardimMetinleri } from "./tr";

export const de: YardimMetinleri = {
  buNe: (ad) => `${ad}: Was bedeutet das`,
  neyiDegistirir: "Was sich ändert",
  kabukKomutlari: {
    ne: "Befehle, die der Agent im Terminal ausführt, etwa Tests, Installationen und Git.",
    degisen:
      '"Jedes Mal fragen" legt dir jeden Befehl vor. "Bei sicheren Befehlen nicht fragen" lässt Befehle, die nur lesen, ohne Frage zu. "Nicht fragen" fragt nur bei Befehlen, die zerstörerisch aussehen; deine Verbotsregeln gelten weiter. Befehle, die Codex nicht vorlegt, sind davon ausgenommen. Regeln prüfen den Text des Befehls; einen Befehl, der eine Datei erreicht, ohne sie zu nennen, sehen sie nicht.',
  },
  dosyaYazma: {
    ne: "Wenn der Agent eine Datei anlegt oder ändert.",
    degisen:
      '"Jedes Mal fragen" legt dir jede Änderung vor. "Im Projekt frei" lässt gewöhnliche Projektdateien ohne Frage zu; Dateien außerhalb sowie Einstellungen und Skripte werden weiter gefragt.',
  },
  codexOnayi: {
    ne: "Wann Codex dich fragt, bevor es handelt.",
    degisen:
      "Was Codex nicht fragt, erreicht Phoenix nie; deine Regeln gelten dort nicht. Eine lockerere Wahl gilt ab deiner nächsten Nachricht, eine strengere stoppt laufende Arbeit sofort.",
  },
  codexYazma: {
    ne: "Wo Codex Dateien ändern darf.",
    degisen:
      'Bei "Nur lesen" werden Dateiänderungen abgelehnt. "Überall schreiben" öffnet auch alles außerhalb des Projekts.',
  },
  sikiModAdi: "Strenger Modus",
  sikiMod: {
    ne: "Für vom Telefon gestartete Arbeit gelten nur die in Phoenix gespeicherten Berechtigungsregeln.",
    degisen:
      "Die eigene Erlaubnisliste des Agenten zählt hier nicht. Kann nicht ausgeschaltet werden.",
  },
};

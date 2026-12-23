import type { BilgisayarMetinleri } from "./tr";

export const de: BilgisayarMetinleri = {
  baslik: "Computer benutzen",
  ayar: "Agenten in anderen Programmen arbeiten lassen",
  aciklama:
    "Claude, Codex und Gemini sehen das Fenster eines Programms, das du erlaubst, klicken und tippen darin. Gilt für Chats, die ab jetzt beginnen.",
  kipler: {
    off: "Aus",
    ask_every_action: "Bei jeder Aktion fragen",
    ask_risky_only: "Nur bei Risiko fragen",
  },
  sinirlar: [
    "Welches Programm es ist, wird in jedem Chat gefragt.",
    "Phoenix, Terminals, Systemeinstellungen und Passwortmanager lassen sich nie öffnen.",
    "In ein Passwortfeld tippt kein Agent; das machst du.",
    "Bei Schaltflächen, die nach Senden, Löschen oder Kaufen aussehen, wird immer gefragt. Phoenix erkennt sie am Namen, den das Programm angibt; ein irreführender Name fällt nicht auf.",
    "Das Bild des Fensters geht an das Modell des Agenten; sein Programm kann es in eigenen Aufzeichnungen behalten.",
    "Strg+Alt+Esc schließt alle sofort, in welchem Programm du auch bist.",
  ],
  acik: (ajan) => `${ajan} kann in anderen Programmen arbeiten`,
  kapat: "Stoppen",
  kart: {
    open: (ajan, uygulama) => `${ajan} möchte ${uygulama} benutzen`,
    click: (ajan, uygulama) => `${ajan} möchte in ${uygulama} klicken`,
    type: (ajan, uygulama) => `${ajan} möchte in ${uygulama} tippen`,
    press: (ajan, uygulama) => `${ajan} möchte in ${uygulama} Tasten drücken`,
  },
  riskli: "Möglicherweise riskant",
  acmaNotu:
    "Wenn du zustimmst, sieht dieser Chat das Fenster dieses Programms mit allem, was darin steht. Du kannst jederzeit stoppen.",
  yazilacak: "Was getippt wird",
  programinAdi: "Name laut Programm:",
  adYok: "Das Programm nennt für diese Stelle keinen Namen.",
  adimlar: {
    apps: "Programme angesehen",
    open: "Programm angefragt",
    look: "Fenster angesehen",
    click: "geklickt",
    type: "getippt",
    press: "Tasten gedrückt",
    scroll: "gescrollt",
  },
};

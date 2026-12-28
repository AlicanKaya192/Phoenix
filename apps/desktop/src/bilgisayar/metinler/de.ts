import type { BilgisayarMetinleri } from "./tr";

export const de: BilgisayarMetinleri = {
  baslik: "Computer benutzen",
  ayar: "Agenten in anderen Programmen arbeiten lassen",
  aciklama:
    "Claude, Codex und Gemini sehen das Fenster eines Programms, das du erlaubst, klicken und tippen darin. In offenen Chats gilt es ab deiner nächsten Nachricht, bei Codex nur in neuen Chats.",
  kipler: {
    off: "Aus",
    ask_every_action: "Bei jeder Aktion fragen",
    ask_risky_only: "Nur bei Risiko fragen",
  },
  sinirlar: [
    "Welches Programm es ist, wird in jedem Chat gefragt.",
    "Phoenix, Terminals, Systemeinstellungen und Passwortmanager bleiben zu, bis du sie unten freigibst.",
    "In ein Passwortfeld kann ein Agent erst schreiben, wenn du es unten freigibst. Was dort steht, sieht er auch nicht: Im Bild ist es abgedeckt. Phoenix erkennt das Feld an dem, was das Programm darüber sagt.",
    "Bei Schaltflächen, die nach Senden, Löschen oder Kaufen aussehen, wird vorher gefragt. Phoenix erkennt sie am Namen, den das Programm angibt; ein irreführender Name fällt nicht auf.",
    "Das Bild des Fensters geht an das Modell des Agenten; sein Programm kann es in eigenen Aufzeichnungen behalten.",
    "Strg+Alt+Esc schließt alle sofort, in welchem Programm du auch bist.",
  ],
  acik: (ajan) => `${ajan} kann in anderen Programmen arbeiten`,
  gosterir: (ajan) => `${ajan} kann dir auf dem Bildschirm etwas zeigen, aber nichts tun`,
  kapat: "Stoppen",
  kart: {
    guide: (ajan, uygulama) => `${ajan} möchte dir in ${uygulama} den Weg zeigen`,
    open: (ajan, uygulama) => `${ajan} möchte ${uygulama} benutzen`,
    click: (ajan, uygulama) => `${ajan} möchte in ${uygulama} klicken`,
    drag: (ajan, uygulama) => `${ajan} möchte in ${uygulama} ziehen oder zeichnen`,
    type: (ajan, uygulama) => `${ajan} möchte in ${uygulama} tippen`,
    press: (ajan, uygulama) => `${ajan} möchte in ${uygulama} Tasten drücken`,
  },
  riskli: "Möglicherweise riskant",
  rehberNotu:
    "Wenn du zustimmst, sieht dieser Chat das Fenster und setzt Markierungen auf deinen Bildschirm. Klicken und tippen kann er nicht.",
  acmaNotu:
    "Wenn du zustimmst, sieht dieser Chat das Fenster dieses Programms mit allem, was darin steht. Du kannst jederzeit stoppen.",
  yazilacak: "Was getippt wird",
  programinAdi: "Name laut Programm:",
  adYok: "Das Programm nennt für diese Stelle keinen Namen.",
  adimlar: {
    guide: "wollte den Weg zeigen",
    point: "gezeigt",
    apps: "Programme angesehen",
    open: "Programm angefragt",
    look: "Fenster angesehen",
    click: "geklickt",
    drag: "gezogen",
    type: "getippt",
    press: "Tasten gedrückt",
    scroll: "gescrollt",
  },
};

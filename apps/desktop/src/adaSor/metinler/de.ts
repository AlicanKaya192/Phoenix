import type { AdaSorMetinleri } from "./tr";

export const de: AdaSorMetinleri = {
  yerTutucu: "Phoenix fragen",
  devam: "Weiterfragen",
  gonder: "Fragen",
  kapat: "Schließen (Esc)",
  yeni: "Neue Frage",
  secim: (secili) => `KI und Modell: ${secili}`,
  yer: (secili) => `Arbeitsort: ${secili}`,
  yerler: "Arbeitsort",
  projesiz: "Ohne Projekt",
  projeGerek: (ajan) =>
    `${ajan} kann nicht ohne Projekt arbeiten: Es lässt sich nicht in einem Ordner halten. Öffne in Phoenix ein Projekt oder wähle eine andere KI.`,
  kaydedilir: "Wird im Vault festgehalten",
  kaydedilmez: "Wird nicht im Vault festgehalten",
  baslamadi: "Der Chat konnte nicht starten. Sieh in Phoenix nach, ob die KI bereit ist.",
  gitmedi: "Die Nachricht wurde nicht gesendet. Versuche es erneut oder öffne sie im Chat.",
  bilgisayarAcik: "Darf den Computer benutzen",
  bilgisayarKapali: "Darf den Computer nicht benutzen",
  bilgisayarOlmadi:
    "Das ließ sich nicht ändern. Den Grund zeigt Phoenix in den Einstellungen unter Sicherheit.",
  ayar: {
    ad: "Auf der Insel fragen",
    aciklama:
      "Drücke diese Tasten in jedem Programm kurz, um zu schreiben, oder halte sie, um zu sprechen; beim Loslassen wird gefragt, und die Antwort erscheint auf der Insel. Das Mikrofon ist nur an, solange du sie hältst. Der Chat bleibt in Phoenix, dein Bildschirm wird nicht gesendet.",
    baskasinda: "Ein anderes Programm benutzt diese Tasten. Wähle andere.",
    yok: "Funktioniert auf diesem System noch nicht.",
    adaKapali: "Funktioniert nicht, solange die Insel aus ist.",
    tuslar: {
      kapali: "Aus",
      ctrl_shift: "Strg + Umschalt + Leertaste",
      alt: "Alt + Leertaste",
      ctrl_alt: "Strg + Alt + Leertaste",
    },
  },
};

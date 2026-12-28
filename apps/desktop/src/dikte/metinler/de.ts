import type { DikteMetinleri } from "./tr";

export const de: DikteMetinleri = {
  sesleYaz: "Diktieren",
  dil: "Diktiersprache",
  dilAciklama: "Die Sprache, in der du ins Mikrofon im Nachrichtenfeld sprichst.",
  aciliyor: "Das Mikrofon wird geöffnet…",
  ilkYazi: "Ich höre zu. Die ersten Wörter können ein paar Sekunden dauern; sprich ruhig weiter.",
  dinliyor: "Ich höre zu. Bei jeder Pause wird geschrieben; Esc oder das Mikrofon beendet es.",
  bitiyor: "Deine letzten Wörter werden geschrieben…",
  dosyaYok: (boyut) =>
    `Zum Diktieren muss zuerst das Hörmodell geladen werden: ${boyut}, einmal, von huggingface.co. Deine Stimme wird auf diesem Computer in Text umgewandelt und nicht gespeichert.`,
  sorun: {
    no_microphone: "Kein Mikrofon gefunden. Schließ eins an und versuch es noch einmal.",
    gone: "Das Zuhören hat unerwartet aufgehört. Das Geschriebene ist noch da; du kannst neu beginnen.",
    baslamadi: "Das Zuhören ließ sich nicht starten. Versuch es noch einmal.",
  },
};

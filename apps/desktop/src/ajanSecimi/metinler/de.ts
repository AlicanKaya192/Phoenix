import type { SecimMetinleri } from "./tr";

export const de: SecimMetinleri = {
  menu: "Agent und Modell",
  hazir: "bereit",
  denenmemis: "bereit · Version ungetestet",
  giris: "Anmeldung erforderlich",
  kuruluDegil: "nicht installiert",
  surumEski: "Version nicht unterstützt",
  model: (n) => (n === 1 ? `${n} Modell` : `${n} Modelle`),
  varsayilan: "Standard",
  varsayilanModel: "Standardmodell",
  kendisiSecer: (cli) => `${cli} wählt selbst`,
  cipVarsayilan: (ajan) => `${ajan} · Standardmodell`,
  yenile: "Liste aktualisieren",
  yukleniyor: (cli) => `${cli} stellt die Modellliste bereit`,
  listeYok: "keine Liste",
  alinamadi: "Modellliste nicht verfügbar",
  alinamadiAciklama: (cli) =>
    `${cli} hat keine Liste geliefert. Du kannst mit dem Standardmodell beginnen.`,
  yenileniyor: "Liste wird aktualisiert",
  yenilenemedi: "Liste nicht aktualisiert",
  caba: "Denkaufwand",
  cabaVarsayilan: "Standard",
  cabalar: {
    none: "Aus",
    minimal: "Minimal",
    low: "Niedrig",
    medium: "Mittel",
    high: "Hoch",
    xhigh: "Sehr hoch",
    max: "Maximal",
  },
};

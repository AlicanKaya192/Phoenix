import type { IlerlemeMetinleri } from "./tr";

export const de: IlerlemeMetinleri = {
  ilerleme: "Fortschritt",
  guncellendi: (saat) => `aktualisiert ${saat}`,
  yerinde: "Diese Karte wird an Ort und Stelle aktualisiert; sie fügt keine Nachrichten hinzu.",
  durum: {
    done: "fertig",
    running: "läuft",
    stopped: "nicht beendet",
    pending: "wartet",
  },
  dahaFazla: (sayi) => (sayi === 1 ? "1 weiterer Schritt" : `${sayi} weitere Schritte`),
  ajanIcerigi: "Inhalt des Agenten",
  agYok: "kein Netz",
  dosyaYok: "keine Dateien",
  izinYok: "keine Rechte",
  sayfa: (baslik) => `${baslik}: vom Agenten gezeigte Seite`,
  yalitilmis:
    "Isolierter Rahmen. Sein Inhalt sind Daten; er kann der App keine Nachrichten senden und weder Fenster noch Links öffnen.",
  engellendi: "Der Rahmen wollte einen externen Link öffnen; er wurde nicht geöffnet.",
};

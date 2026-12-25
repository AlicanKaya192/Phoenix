import type { PlanMetinleri } from "./tr";

const adimlar = (sayi: number) => (sayi === 1 ? "1 Schritt" : `${sayi} Schritte`);

export const de: PlanMetinleri = {
  oncePlan: "Zuerst einen Plan verlangen",
  planIsteme: "Keinen Plan mehr verlangen",
  bekliyor: "Plan · wartet auf Freigabe",
  degisti: "Plan geändert, neue Freigabe nötig",
  onaylandi: "Plan freigegeben",
  reddedildi: "Plan abgelehnt",
  onaylanmadi: "Plan nicht freigegeben",
  geriCekildi: "Plan nicht mehr gültig",
  adimSayisi: adimlar,
  oncekiGecersiz: "Die frühere Freigabe gilt nicht mehr.",
  degistirilemedi: "Die Planpflicht konnte nicht geändert werden; sie bleibt, wie sie war.",
  reddet: "Ablehnen",
  onayla: "Freigeben",
  yenidenOnayla: "Erneut freigeben",
  ozetKaydedilir: "Mit der Freigabe wird eine Zusammenfassung des Plans gespeichert.",
  adimdanSonrasi: (no) =>
    `Bis zur neuen Freigabe werden Schritt ${no} und die folgenden nicht ausgeführt.`,
  kabuk:
    "Die Freigabe erlaubt nur das Schreiben in die Dateien, die in den Schritten stehen. Shell-Befehle lassen sich keinem Schritt zuordnen: Ohne passende Berechtigungsregel wirst du bei jedem Befehl gefragt, der mehr als liest, auch bei der lockersten Einstellung.",
  dosyaYazmaz: "schreibt keine Datei",
  klasorunTamami: "der ganze Ordner",
  onaylananOzet: (saat) => `Freigegebene Zusammenfassung · ${saat}`,
  isaret: { added: "hinzugefügt", removed: "entfernt", finished: "erledigt" },
  onayAyraci: (sayi) => `Plan freigegeben · ${adimlar(sayi)} · Zusammenfassung gespeichert`,
  adim: (no) => `Schritt ${no}`,
  adimBitti: (no) => `Schritt ${no} erledigt`,
  onaysiz: "nicht freigegeben, nicht ausgeführt",
  ac: "Öffnen",
  kapat: "Plan schließen",
  acik: "Rechts geöffnet",
  belge: {
    baslik: "Plan",
    adimlar: "Schritte",
    cikarilan: "Entfernte Schritte",
    no: "Nr.",
    adim: "Schritt",
    dosyalar: "Dateien",
    durum: "Stand",
  },
  ipucu: {
    isteniyor: (proje) =>
      `${proje} · zuerst wird ein Plan verlangt · nicht freigegebene Schritte laufen nicht`,
    izliyor: (proje) =>
      `${proje} · an den Plan der Hauptsitzung gebunden · nicht freigegebene Schritte laufen nicht`,
    bekliyor: (proje) =>
      `${proje} · Plan wartet auf Freigabe · nicht freigegebene Schritte laufen nicht`,
    yeniden: (proje) =>
      `${proje} · Plan wartet auf neue Freigabe · nicht freigegebene Schritte laufen nicht`,
  },
};

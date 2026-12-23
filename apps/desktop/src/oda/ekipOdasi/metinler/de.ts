import type { EkipOdasiMetinleri } from "./tr";

export const de: EkipOdasiMetinleri = {
  bolumler: "Teamansicht",
  grafik: "Karte",
  oda: "Raum",
  projeYok: "Wähle zuerst einen Projektordner, um den Raum zu sehen.",
  okunuyor: "Raum wird gelesen…",
  okunamadi: "Der Raum konnte nicht gelesen werden.",
  yenidenDene: "Erneut versuchen",
  kapali: {
    baslik: (proje) => `${proje}: Der Raum ist geschlossen`,
    ne: "Im Raum schreibt ihr euch, du und die Agenten dieses Projekts, und führt gemeinsame Notizen.",
    uyari:
      "Nachrichten gehen an die anderen Agenten und damit an deren Anbieter. Agenten können füreinander Züge starten, das Kontingent ist also schneller aufgebraucht.",
    sinir: (tur) =>
      `Du wirst gefragt, wenn ein Agent einem anderen zum ersten Mal Arbeit gibt. Niemand nutzt die Rechte eines anderen, und nach ${tur} Zügen warten alle auf dich.`,
    ac: "Raum öffnen",
  },
  odayiKapat: "Raum schließen",
  zincir: (tur, enCok) => `Kette ${tur} / ${enCok}`,
  zincirNedir: (enCok) =>
    `Züge, die die Agenten füreinander gestartet haben, seit du zuletzt im Raum geschrieben hast. Bei ${enCok} hören sie auf.`,
  zincirDoldu:
    "Die Agenten können keine weiteren Züge füreinander starten. Schreib in den Raum, damit es weitergeht.",
  liderModu: "Leitungsmodus",
  katilan: (sayi) => (sayi === 1 ? "1 Agent · du" : `${sayi} Agenten · du`),
  veriNotu: "Nachrichten der Agenten werden als Daten übergeben",
  mesajYok: "Noch keine Nachrichten im Raum.",
  sen: "Du",
  lider: "Leitung",
  gorev: "Aufgabe",
  mesaj: "Nachricht",
  yanitGerekmez: "keine Antwort nötig",
  turBaslamadi: "kein Zug gestartet",
  yolda: "wartet, bis sie dran ist",
  ulasmadi: "hat den Agenten nicht erreicht",
  yaz: "In den Raum schreiben; mit @ einen Agenten ansprechen",
  gonder: "Senden",
  yanitGerekmiyor: "Keine Antwort nötig",
  uyeler: "Agenten im Raum",
  odayaYaz: (ad) => `In den Raum statt an ${ad} schreiben`,
  alan: {
    kimse: "Die Nachricht steht im Raum und startet keinen Zug.",
    biri: (ad) => `${ad} bekommt mit dieser Nachricht einen Zug.`,
    lider: (ad) => `${ad} hat die Leitung und bekommt mit dieser Nachricht einen Zug.`,
    hepsi: (sayi) =>
      sayi === 1
        ? "Der eine Agent im Raum bekommt mit dieser Nachricht einen Zug."
        : `Jeder der ${sayi} Agenten im Raum bekommt mit dieser Nachricht einen Zug.`,
    bos: "Gerade läuft kein Agent im Raum; die Nachricht bleibt dort stehen.",
  },
  ret: {
    closed: "Der Raum ist geschlossen, es wurde nichts geschrieben.",
    empty: "Es gibt nichts zu schreiben.",
    too_long: "Zu lang, es wurde nichts geschrieben. Kürze den Text und versuche es erneut.",
    secret:
      "Nicht geschrieben: Der Text enthält etwas, das wie ein Schlüssel oder Passwort aussieht.",
    gone: "Nicht geschrieben: Dieser Agent läuft nicht mehr.",
    too_many_notes: "Der Raum fasst keine weiteren Notizen. Lösche zuerst ein paar.",
  },
  ulasilamadi: "Phoenix hat nicht geantwortet. Dein Text ist noch da; versuche es erneut.",
  liderKarti: {
    baslik: "Leitung",
    butce: (enCok) => `Kette endet auch im Leitungsmodus bei ${enCok}`,
    senSectin: "von dir gewählt",
    yok: "Keine Leitung",
    yokAciklama: "Jeder Agent antwortet dir und dem Agenten, der ihm geschrieben hat.",
    calismiyor: "Die Leitung läuft gerade nicht",
    calismiyorAciklama: "Sie leitet wieder, sobald ihr Chat weitergeht; oder wähle jemand anderen.",
    yalnizSen: "Nur du wählst die Leitung; Agenten können sie nicht ändern.",
    kapaliGelir: "Der Leitungsmodus ist anfangs aus.",
  },
  liderPenceresi: {
    baslik: "Leitungsmodus einschalten",
    aciklama:
      "Der gewählte Agent verteilt die Arbeit und legt die Reihenfolge fest. Agenten schreiben sich mehr, das Kontingent ist schneller aufgebraucht.",
    secim: "Leitung · nur du wählst",
    yetki:
      "Die Leitung lässt jeden Agenten höchstens mit ihren eigenen Rechten arbeiten; sie kann keine vergeben.",
    ac: "Einschalten",
    ajanYok: "Starte zuerst einen Agenten in diesem Projekt, um eine Leitung zu wählen.",
  },
  notlar: {
    baslik: "Raumgedächtnis",
    sayi: (sayi) => (sayi === 1 ? "1 Notiz" : `${sayi} Notizen`),
    bos: "Noch keine Notizen.",
    yeni: "Eine kurze Notiz, die alle kennen sollten",
    ekle: "Notiz hinzufügen",
    aciklama:
      "Jede Notiz zeigt, wer sie geschrieben hat, und lässt sich löschen. Agenten bekommen Notizen als Daten.",
    sil: (metin) => `Notiz löschen: ${metin}`,
    silinsinMi: "Endgültig löschen?",
    evet: "Löschen",
    vazgec: "Abbrechen",
  },
  bekleme: {
    baslik: "Beobachten und Warten",
    sayi: (sayi) => (sayi === 1 ? "1 Agent" : `${sayi} Agenten`),
    bos: "Gerade wartet kein Agent.",
    bitince: (ad) => `wartet: bis ${ad} den Zug beendet`,
    bitinceYaDaSen: (ad) => `wartet: bis ${ad} fertig ist oder dich braucht`,
    izliyor: (yol) => `beobachtet: ${yol}`,
    bekliyor: "wartet",
    yalnizOkur: "liest nur",
    aciklama: "Wer beobachtet, liest nur. Wer wartet, ist dran, sobald eintritt, worauf er wartet.",
    haber: "Nachricht",
    bitti: (ad) => `${ad} hat den Zug beendet.`,
    kapandi: (ad) => `${ad} läuft nicht mehr.`,
    seniBekliyor: (ad) => `${ad} wartet auf dich.`,
    degistirdi: (ad, dosyalar) => `${ad} hat geändert: ${dosyalar}`,
    buTurdaOkur: "Liest in diesem Zug nur",
  },
  sohbette: {
    odadan: "Aus dem Raum",
    sinirli: (ad) => `Darf in diesem Zug höchstens so viel wie ${ad}`,
  },
  izin: {
    baslik: (ajan, kime) => `${ajan} möchte ${kime} aus dem Raum Arbeit geben`,
    metin: "Die Nachricht",
    ilk: (kime) =>
      `Die erste Nachricht zwischen diesen beiden. Bei Ja bekommt ${kime} einen Zug, und spätere werden nicht mehr erfragt.`,
  },
  denetim: (sayi) =>
    sayi === 0
      ? "Kein Raum ist geöffnet"
      : `Raum in ${sayi} ${sayi === 1 ? "Projekt" : "Projekten"} geöffnet`,
  arac: {
    yazdi: (kime) => `hat in den Raum geschrieben → ${kime}`,
    okudu: "hat den Raum gelesen",
    not: "hat eine Notiz im Raum hinterlassen",
    sordu: "hat um eine Entscheidung gebeten",
    bekliyor: "wartet auf Nachricht",
  },
  tirmanis: {
    ad: "schrittweise",
    soruldu: (ad, saat) => `${ad} wurde gefragt · ${saat}`,
    birakti: "überlässt es dir",
    simdi: "Du wirst gefragt · jetzt",
    yetkisiz:
      "Deine Antwort ist nur eine Entscheidung; sie gibt keinem Agenten eine neue Berechtigung.",
  },
};

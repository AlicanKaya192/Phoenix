import type { SonraMetinleri } from "./tr";

export const de: SonraMetinleri = {
  zamanla: "Nachricht planen",
  zamaniDegistir: "Zeit ändern",
  zamaniKaldir: "Zeit entfernen",
  gonderilecek: (an) => `${an} · wird gesendet`,
  ipucu: (proje) => `${proje} · geplante Nachricht · Strg Enter plant sie ein`,
  hazir: {
    saat: "In einer Stunde",
    aksam: "Am Abend",
    sabah: "Am Morgen",
    kota: "Wenn das Kontingent erneuert ist",
  },
  baskaZaman: "Andere Zeit",
  gun: "Tag",
  saat: "Uhrzeit",
  sec: "Wählen",
  baslik: (sayi) => (sayi === 1 ? "1 geplante Nachricht" : `${sayi} geplante Nachrichten`),
  burada: "bleibt hier, bis sie gesendet wird",
  duzenle: "Bearbeiten",
  iptal: "Verwerfen",
  simdiGonder: "Jetzt senden",
  duzenleBaslik: "Geplante Nachricht bearbeiten",
  mesaj: "Nachricht",
  zaman: "Zeit",
  kaydet: "Speichern",
  tutulan: {
    missed: "Phoenix lief zur geplanten Zeit nicht. Nicht gesendet.",
    not_taken: "Sie konnte dem Agenten nicht übergeben werden. Nicht gesendet.",
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt es nicht. Nicht gesendet.",
  },
  kotaBekler: (an) =>
    an === null
      ? "Das Kontingent ist aufgebraucht; wann es sich erneuert, ist unbekannt. Danach wird gesendet."
      : `Das Kontingent ist aufgebraucht und erneuert sich ${an}. Danach wird gesendet.`,
  eksiz: "Eine Nachricht mit Dateien oder Bildern lässt sich nicht planen.",
  politika: "Die Richtliniendatei dieses Computers erlaubt keine geplanten Nachrichten.",
  olmadi: "Phoenix konnte das nicht tun. Versuche es erneut.",
  redler: {
    no_such_message:
      "Diese Nachricht steht nicht mehr auf der Liste; sie wurde gesendet oder verworfen.",
    no_such_chat: "Diesen Chat gibt es nicht mehr.",
    no_text: "Die Nachricht darf nicht leer sein.",
    too_long: "Die Nachricht ist zu lang.",
    too_many: "Mehr Nachrichten lassen sich nicht planen. Verwirf zuerst eine.",
    holds_secret: "Im Text sieht etwas wie ein Passwort oder Schlüssel aus. Entferne es.",
    bad_time:
      "Wähle eine Zeit innerhalb eines Jahres, die noch nicht vorbei ist. Schreibe sie wie 09:00.",
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt das nicht.",
  },
  gorev: {
    baslatti: (ad) => ["Gestartet von der Aufgabe ", ad],
    kosullar: "unbeaufsichtigt · strenger Modus",
    bekliyor: "Die Aufgabe wartet",
    beri: (an) => `seit ${an}`,
    kota: "Kontingent",
    doldu: (an) =>
      an === null ? "aufgebraucht, Erneuerung unbekannt" : `aufgebraucht, Erneuerung ${an}`,
    bilinmiyor: "unbekannt",
    yuzde: (yuzde) => `${yuzde} % verbraucht`,
    kartBaslik: (ajan) => `Kontingent von ${ajan} aufgebraucht`,
    yenilenme: (an, program) => `Erneuerung ${an} · laut ${program}`,
    yenilenmeBilinmiyor: "Erneuerung unbekannt",
    surer:
      "Die Aufgabe wartet hier und macht von selbst dort weiter, wo sie stand, sobald sich das Kontingent erneuert.",
    sorulur:
      "Die Aufgabe wartet hier. Phoenix rät nicht, wann sich das Kontingent erneuert: Es fragt ab und zu nach, danach geht die Aufgabe dort weiter, wo sie stand.",
    durdur: "Aufgabe stoppen",
    dene: "Jetzt versuchen",
  },
};

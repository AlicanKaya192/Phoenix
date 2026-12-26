import type { EklentiMetinleri } from "./tr";

export const de: EklentiMetinleri = {
  baslik: "Installierte Erweiterungen",
  ozet: (sayi, acik) => `${sayi} ${sayi === 1 ? "Erweiterung" : "Erweiterungen"} · ${acik} an`,
  denetim: (sayi) => (sayi === 0 ? "Kein Plugin ist an" : `Plugins an: ${sayi}`),
  okunuyor: "Erweiterungen werden gelesen …",
  okunamadi: "Die Erweiterungen konnten nicht gelesen werden.",
  yenidenDene: "Erneut versuchen",
  olmadi: "Phoenix konnte das nicht tun. Versuche es erneut.",
  mcpyeGit: "MCP-Server und Konten",
  klasordenKur: "Aus Ordner installieren",
  bos: "Keine Erweiterung installiert",
  bosAciklama:
    "Eine Erweiterung ist ein kleines Programm, das du aus einem Ordner deines Computers installierst: Es tut etwas, wenn eine Arbeit fertig ist, oder gibt den Agenten Werkzeuge.",
  not: "Eine Erweiterung ist ein eigenes Programm; ihr Code läuft nicht in Phoenix. Ruft ein Agent eines ihrer Werkzeuge auf, wirst du wie gewohnt gefragt.",
  kaynak:
    "Eine Erweiterung wird nur aus einem Ordner dieses Computers installiert; Phoenix lädt keine herunter. Sie ist zuerst ausgeschaltet.",
  dosya: "Beschreibungsdatei",
  ad: "Name",
  surum: "Version",
  yayimci: "Autor",
  dosyaSayisi: "Dateien",
  dinler: "Zuhörer",
  arac: "Werkzeuge",
  yazan: (kim) => `Von ${kim}`,
  secenekler: (ad) => `${ad}: Optionen`,
  izinleriDegistir: "Rechte ändern",
  degerleriGir: "Werte eingeben",
  kaldir: "Entfernen",
  ajan: {
    ad: "Erweiterungsagent",
    urun: "Agenten der Erweiterungen",
    baslik: "Agent",
    sormayabilir: "handelt evtl. ungefragt",
    aciklama:
      "Der mitgebrachte Agent ist ein fremdes Programm: Er kann ohne Rückfrage Dateien ändern und Befehle ausführen. Phoenix fragt dich nur, wonach er fragt, und zeigt im Chat, was er tut.",
    kapali:
      "Die Erweiterung mit dem Agenten dieses Chats ist aus oder entfernt. Schalte sie ein, dann geht der Chat weiter.",
  },
  istekler: "Was sie möchte",
  istek: {
    olay: (olaylar) => `Erfährt: ${olaylar}`,
    okur: "Lesen, was in Chats steht",
    yazar: "Nachrichten in Chats schreiben",
    arac: "Den Agenten Werkzeuge geben",
    ajan: "Einen eigenen Agenten mitbringen",
    site: (site) => `Internet: ${site}`,
    deger: (ad) => `Wert: ${ad}`,
  },
  olaylar: {
    session_started: "Chat begonnen",
    turn_started: "Agent arbeitet",
    waiting_for_you: "wartet auf deine Antwort",
    turn_finished: "Arbeit fertig",
    turn_failed: "Arbeit abgebrochen",
    session_ended: "Chat geschlossen",
  },
  izinYok: "nicht erlaubt",
  zorlanamaz: "nicht erzwingbar",
  zorlanamazAciklama:
    "Eine Zeile mit „nicht erzwingbar“ ist nur eine Angabe der Erweiterung; Phoenix kann nicht steuern, wohin das Programm ins Internet geht.",
  durum: {
    off: "aus",
    ready: "an",
    running: "läuft",
    ended: "beendet",
    not_started: "nicht gestartet",
    wrote_too_often: "angehalten",
    changed: "Datei geändert",
  },
  durumAciklama: {
    ended: (kod) =>
      kod === null
        ? "Das Programm hat sich selbst beendet."
        : `Das Programm hat sich selbst beendet (Code ${kod}).`,
    not_started:
      "Das Programm konnte nicht gestartet werden. Vielleicht fehlt auf diesem Computer ein Programm, das es braucht.",
    wrote_too_often:
      "Sie wurde angehalten, weil sie in einer Stunde mehr als 60 Nachrichten geschrieben hat.",
    changed: (dosya) =>
      `Die Datei „${dosya}“ hat sich seit der Installation geändert. Wenn du ihr vertraust, installiere sie neu aus ihrem Ordner.`,
  },
  yenidenBaslat: "Neu starten",
  kur: {
    baslik: "Erweiterung aus einem Ordner installieren",
    klasor: "Ordner",
    sec: "Ordner wählen",
    baska: "Anderer Ordner",
    okunuyor: "Ordner wird gelesen …",
    yerine: (eski) =>
      `Sie ersetzt die Version ${eski}; nach ihren Rechten wirst du erneut gefragt.`,
    kapaliGelir: "Sie ist zuerst ausgeschaltet; beim Einschalten wählst du, was sie darf.",
    kur: "Installieren",
  },
  ac: {
    baslik: (ad) => `${ad} einschalten`,
    risk: "Dieses Programm läuft auf deinem Computer mit deinen Rechten: Es kann deine Dateien lesen und ins Internet gehen. Schalte es nicht ein, wenn du dem Autor nicht vertraust.",
    izinler: "Was sie darf",
    okur: "Lesen, was in Chats steht",
    okurAciklama: "Sie sieht deine Nachrichten und die Antworten der Agenten in allen Chats.",
    yazar: "Nachrichten in Chats schreiben",
    yazarAciklama:
      "Eine Nachricht von ihr lässt den Agenten arbeiten und beginnt mit ihrem Namen. Der Agent arbeitet mit deinen Rechte-Einstellungen.",
    ac: "Einschalten",
    kaydet: "Speichern",
  },
  deger: {
    baslik: (ad) => `${ad}: Werte`,
    aciklama: "Sie liegen im Schlüsselbund des Systems und gehen nur an diese Erweiterung.",
    kayitli: "gespeichert",
    yok: "nicht eingegeben",
    kaydet: "Speichern",
  },
  kaldirma: {
    baslik: (ad) => `${ad} entfernen?`,
    ne: "Ihre Kopie in Phoenix, ihre Rechte und ihre gespeicherten Werte werden gelöscht. Der Ordner, aus dem du sie installiert hast, bleibt unberührt.",
    kaldir: "Entfernen",
  },
  ret: {
    unknown: "Diese Erweiterung steht nicht mehr in der Liste.",
    folder_unreadable: "Der Ordner konnte nicht gelesen werden.",
    no_plugin_file:
      "In diesem Ordner gibt es keine Datei phoenix-eklenti.json; das ist keine Phoenix-Erweiterung.",
    made_for_newer: "Diese Erweiterung ist für ein neueres Phoenix geschrieben.",
    id_invalid:
      "Die Kennung der Erweiterung passt nicht: Erlaubt sind Buchstaben, Ziffern, - und _, und sie darf nicht mit „phoenix“ beginnen.",
    name_taken: "Du hast einen MCP-Server mit demselben Namen. Benenne zuerst diesen um.",
    asks_nothing:
      "Diese Erweiterung tut nichts: Sie hat weder Zuhörer noch Werkzeuge noch einen Agenten.",
    too_large:
      "Der Ordner ist zu groß: Höchstens 500 MB und 20.000 Dateien können installiert werden.",
    secret_in_text:
      "In der Beschreibungsdatei steht offen ein Passwort oder Schlüssel. Der Autor sollte ihn in die Liste „secrets“ verschieben.",
    not_what_was_seen:
      "Der Ordner hat sich geändert, seit du ihn angesehen hast. Sieh noch einmal nach.",
    vault_failed: "Der Schlüsselbund des Systems hat den Wert nicht angenommen.",
    copy_failed:
      "Die Dateien konnten nicht kopiert werden. Prüfe, ob auf der Festplatte Platz ist.",
  },
  retAyrinti: {
    file_not_understood: (neden) => `Die Beschreibungsdatei wurde nicht verstanden: ${neden}`,
    command_invalid: (komut) => `Das Programm, das sie startet, wurde nicht gefunden: ${komut}`,
    value_name_invalid: (ad) => `Der Wert passt nicht: ${ad}`,
    link_inside: (dosya) =>
      `Im Ordner gibt es eine Verknüpfung, die woandershin führt: ${dosya}. Ein solcher Ordner wird nicht installiert.`,
    changed: (dosya) =>
      `Die Datei „${dosya}“ hat sich seit der Installation geändert. Installiere die Erweiterung neu aus ihrem Ordner.`,
    value_missing: (ad) => `Gib zuerst den Wert ${ad} ein.`,
  },
};

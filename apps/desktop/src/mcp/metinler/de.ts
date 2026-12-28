import type { McpMetinleri } from "./tr";

const werkzeuge = (n: number) => (n === 1 ? "1 Werkzeug" : `${n} Werkzeuge`);

export const de: McpMetinleri = {
  sunucular: "Server",
  ozet: (n, acik) => `${n} Server · ${acik} an`,
  iceAktar: "Importieren",
  sunucuEkle: "Server hinzufügen",
  sutunSunucu: "Server",
  sutunDurum: "Status",
  sutunDeneme: "Letzter Test",
  sutunEylem: "Testen, ein- oder ausschalten",
  onayli: "freigegeben",
  onaysiz: "nicht freigegeben",
  denenmedi: "nicht getestet",
  denenemez: "nicht testbar",
  cevapYok: (zaman) => `keine Antwort · ${zaman}`,
  aracSayisi: (n, zaman) => `${werkzeuge(n)} · ${zaman}`,
  dene: "Testen",
  deneAdi: (ad) => `${ad}: testen`,
  duzenleAdi: (ad) => `${ad}: bearbeiten`,
  degisti: "Der Befehl hat sich geändert. Er läuft erst wieder, wenn du ihn erneut freigibst.",
  inceleVeOnayla: "Prüfen und freigeben",
  degerYok: (adlar) => `Kein Wert für ${adlar}. Bis dahin bleibt der Server aus.`,
  degeriGir: "Wert eingeben",
  bos: "Noch keine Server",
  bosAciklama:
    "Bis du einen hinzufügst oder importierst, läuft nichts und es wird keine Einstellungsdatei gelesen.",

  hesapBagla: "Konto verbinden",
  hesapBasligi: (ad) => `${ad}-Konto`,
  baglaAdi: (ad) => `${ad}-Konto verbinden`,
  bagla: "Verbinden",
  hesapAciklama:
    "Die Anmeldeseite des Dienstes öffnet sich in deinem Browser. Phoenix sieht dein Passwort nie; der Schlüssel bleibt im Schlüsselbund dieses Computers und wird Agenten nicht genannt.",
  hesapRiski:
    "Was der Agent den Werkzeugen gibt, geht an diesen Dienst, und er kann dort alles verlangen, was dein Konto darf. Jeder Aufruf geht durch die Berechtigungsregeln.",
  baskaHizmet: "MCP-Adresse eines anderen Dienstes",
  girisBekleniyor: (ad) =>
    `Melde dich auf der ${ad}-Seite an, die sich im Browser geöffnet hat, und erlaube den Zugriff. Dieses Fenster schließt sich dann von selbst.`,
  sayfayiAc: "Seite erneut öffnen",
  sayfadaDonus: "Du kannst zu Phoenix zurückkehren und diesen Tab schließen.",
  hesapBagli: "Konto verbunden",
  baglantiyiKes: "Trennen",
  baglantiyiKesAdi: (ad) => `${ad}: Konto trennen`,
  hesapBitti:
    "Das Konto ist abgemeldet. Agenten können es erst wieder nutzen, wenn du es neu verbindest.",
  yenidenBagla: "Neu verbinden",

  neredeDurur: "Wohin geschrieben wird",
  tanimlar: "Liste der Server",
  tanimlarAciklama:
    "In der verschlüsselten Aufzeichnung von Phoenix. Die Einstellungsdateien der CLIs bleiben unberührt.",
  sirlar: "Geheimnisse in Umgebungsvariablen",
  sirlarAciklama:
    "Liegen im Schlüsselbund des Systems; auf dem Bildschirm verdeckt, nie in der Aufzeichnung.",
  herZamanAcik: "immer an",
  not: "Jeder Werkzeugaufruf eines Servers läuft durch die Berechtigungsregeln. Agenten können die Liste nicht ändern; ändern sich Befehl, Argument oder Variablenname, braucht der Server erneut deine Freigabe.",
  sonrakiOturum:
    "Änderungen an der Liste gelten für neue Sitzungen; laufende bleiben, wie sie sind.",
  kimlereVerilir:
    "Eingeschaltete Server bekommen Sitzungen von Claude, Codex und Gemini. Eine Adresse, die den Wert eines Headers braucht, bekommt nur Claude; den anderen müsste der Wert selbst genannt werden.",

  duzenleBaslik: (ad) => `${ad} bearbeiten`,
  ad: "Name",
  ajan: "Agent",
  yalnizcaClaude: "Nur Claude",
  komutYaDaAdres: "Befehl oder Adresse",
  komutYardimi:
    "Keine Shell liest den Befehl: ~, $ und | werden unverändert übergeben. Setze Argumente mit Leerzeichen in Anführungszeichen.",
  degiskenler: "Umgebungsvariablen",
  basliklar: "Header",
  degiskenAdi: (sira) => `Name der ${sira}. Variable`,
  degiskenDegeri: (sira) => `Wert der ${sira}. Variable`,
  kayitliDeger: "gespeichert, zum Ersetzen tippen",
  degiskenEkle: "Variable hinzufügen",
  baslikEkle: "Header hinzufügen",
  degiskeniCikar: (sira) => `${sira}. Variable entfernen`,
  degerYardimi:
    "Werte kommen in den Schlüsselbund des Systems. Nach dem Speichern sind sie auch hier nicht zu sehen.",
  tirnakAcik: "Ein Anführungszeichen ist nicht geschlossen.",
  onayDusecek:
    "Beim Speichern verfällt die Freigabe und der Server geht aus; beim Einschalten prüfst du ihn erneut.",
  ekle: "Hinzufügen",
  kaydet: "Speichern",
  kaldir: "Entfernen",
  kaldirOnay: "Samt Werten entfernen",
  kaldirAdi: (ad) => `Entfernen: ${ad}`,
  kaldirBasligi: (ad) => `${ad} entfernen?`,
  kaldirAciklama:
    "Auch das verbundene Konto und die in Phoenix gespeicherten Werte werden gelöscht. Agenten können ihn nicht mehr nutzen; du kannst ihn wieder hinzufügen.",
  iptal: "Abbrechen",
  kapat: "Schließen",

  onayBasligi: (ad) => `${ad} einschalten?`,
  onayKomut:
    "Solange er an ist, führen neue Sitzungen diesen Befehl auf diesem Computer unter deinem Konto aus:",
  onayAdres: "Solange er an ist, verbinden sich neue Sitzungen mit dieser Adresse:",
  onayRiskKomut:
    "Das Programm kann auf deine Dateien und das Netz zugreifen. Phoenix fragt bei seinen Werkzeugaufrufen, kann das Programm selbst aber nicht überwachen.",
  onayRiskAdres: "Was der Agent den Werkzeugen übergibt, geht an diese Adresse.",
  ortam: "Variablen",
  gonderilenBasliklar: "Header",
  anahtarliktan: "Wert aus dem Schlüsselbund",
  onaylaVeAc: "Freigeben und einschalten",

  deneBasligi: (ad) => `${ad} testen`,
  deneMetni: "Dieser Befehl läuft jetzt auf diesem Computer unter deinem Konto:",
  deneRiski:
    "Während er läuft, kann der Server auf deine Dateien und das Netz zugreifen. Sobald die Werkzeugliste da ist, wird er beendet.",
  calistir: "Ausführen",
  calisiyor: "Läuft…",
  araclar: werkzeuge,
  dahasiVar: "Die Liste geht weiter; nur der Anfang ist zu sehen.",
  aracYok: "Der Server hat geantwortet, bietet aber keine Werkzeuge an.",
  aracNotu: "Namen und Beschreibungen stammen vom Server.",

  iceAktarBasligi: "Server importieren",
  okunuyor: "Dateien werden gelesen…",
  dosyaYok: "Die Datei gibt es nicht.",
  dosyaOkunamadi: "Die Datei ließ sich nicht lesen.",
  dosyadaSunucuYok: "Keine Server in der Datei.",
  zatenEkli: "schon hinzugefügt",
  okunamayanTanim:
    "Nutzt eine Einstellung, die Phoenix nicht unterstützt (etwa $NAME, sse oder eine Anmeldung).",
  aktarinca: "Beim Importieren",
  aktarmaKurallari: [
    "Der Server kommt ausgeschaltet und ohne Freigabe",
    "Vor dem Start wird der ganze Befehl gezeigt",
    "Werte der Variablen werden in den Schlüsselbund kopiert",
    "Die Quelldateien bleiben unverändert",
  ],
  aktar: (n) => `Importieren (${n})`,

  acilamadi: (adlar) =>
    `MCP-Server nicht geöffnet: ${adlar}. Die Sitzung läuft ohne seine Werkzeuge weiter.`,
  denetim: (n) => (n === 0 ? "Kein MCP-Server ist an" : `MCP-Server an: ${n}`),
  ret: {
    unknown: "Dieser Server steht nicht mehr in der Liste.",
    name_invalid:
      "Ein Name hat höchstens 32 Zeichen: englische Buchstaben, Ziffern, Bindestriche und einzelne Unterstriche.",
    name_reserved: "Dieser Name ist reserviert. Wähle einen, der nicht mit „phoenix“ beginnt.",
    name_taken: "Einen Server mit diesem Namen gibt es schon.",
    command_missing: "Gib einen Befehl oder eine Adresse ein.",
    command_not_absolute:
      "Nenne das Programm nur beim Namen (etwa npx) oder mit vollem Pfad. Ein Pfad relativ zum Ordner könnte ein anderes Programm aus dem Projekt starten.",
    text_invalid:
      "Der Befehl ist zu lang oder enthält einen Zeilenumbruch oder ein unsichtbares Zeichen.",
    secret_in_text:
      "Im Befehl oder in der Adresse scheint ein Passwort oder Schlüssel zu stehen, dort könnte es jeder sehen. Gib ihn als Variable ein.",
    address_not_allowed:
      "Nur Adressen, die mit https:// oder http://127.0.0.1 beginnen, ohne Benutzername und Passwort darin.",
    not_what_was_seen:
      "Der Server hat sich geändert, während du ihn angesehen hast. Sieh ihn dir neu an und versuche es noch einmal.",
    vault_failed: "Der Schlüsselbund des Systems hat den Wert nicht angenommen oder nicht gegeben.",
    sign_in_not_offered: "Diese Adresse bietet keine Anmeldung mit einem Konto an.",
    sign_in_needs_registration:
      "Dieser Dienst nimmt nur Apps an, die vorher bei ihm registriert wurden; dein Konto lässt sich hier nicht verbinden.",
    sign_in_unreachable:
      "Der Dienst war nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.",
    sign_in_not_safe:
      "Die Angaben der Adresse zur Anmeldung passen nicht zusammen. Das ist nicht sicher, daher wurde nichts verbunden.",
    sign_in_refused: "Die Anmeldung wurde nicht erlaubt.",
    sign_in_timed_out:
      "Die Anmeldung wurde nicht innerhalb von zehn Minuten beendet. Versuche es erneut.",
    sign_in_given_up: "Die Anmeldung wurde abgebrochen.",
  },
  retAdli: {
    variable_invalid: (ad) => `„${ad}“ geht nicht als Name einer Variable oder eines Headers.`,
    variable_repeated: (ad) => `„${ad}“ steht zweimal da.`,
    value_invalid: (ad) =>
      `Der Wert von „${ad}“ ist zu lang oder enthält ein unzulässiges Zeichen.`,
    value_missing: (ad) => `„${ad}“ hat keinen Wert. Ohne ihn öffnet sich der Server nicht.`,
  },
  deneme: {
    program_not_found:
      "Programm nicht gefunden. Prüfe, ob es installiert und richtig geschrieben ist.",
    argument_not_safe: (parametre) =>
      `Dieses Programm ist ein Windows-Skript (.cmd oder .bat); das Argument „${parametre}“ lässt sich ihm nicht sicher übergeben. Es wurde nicht ausgeführt.`,
    not_started: "Der Server ließ sich nicht starten.",
    ended: (kod) =>
      kod === null
        ? "Der Server hat sich ohne Antwort beendet."
        : `Der Server hat sich ohne Antwort beendet (Exit-Code ${kod}).`,
    timed_out: "Der Server hat eine Minute lang nicht geantwortet und wurde beendet.",
    too_much_output: "Der Server hat zu viel geschrieben und wurde beendet.",
    not_understood: "Die Antwort stammt nicht von einem MCP-Server.",
    address_not_tried: "Server an einer Adresse lassen sich hier nicht testen.",
  },
};

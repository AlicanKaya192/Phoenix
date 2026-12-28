import type { VaultMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("de");
const adet = (sayi: number, tek: string, cok: string) => `${s(sayi)} ${sayi === 1 ? tek : cok}`;

export const de: VaultMetinleri = {
  vault: "Vault",
  sayi: s,
  gorunumler: "Vault-Ansicht",
  notlar: "Notizen",
  harita: "Karte",
  yeniNot: "Neue Notiz",
  yeniNotAdi: "Name der Notiz",
  yeniNotIpucu: "Für einen Ordner / benutzen: entscheidungen/plan",
  olustur: "Erstellen",
  vazgec: "Abbrechen",
  notlardaAra: "Notizen durchsuchen",
  kisayolAra: "Strg O",
  sonuclar: (sayi) => adet(sayi, "Ergebnis", "Ergebnisse"),
  sonucYok: (aranan) => `„${aranan}“ kommt in keiner Notiz vor.`,
  notSayisi: (sayi) => adet(sayi, "Notiz", "Notizen"),
  disaridaKalan: (sayi) => `${adet(sayi, "Element", "Elemente")} nicht angezeigt`,
  disaridaKalanNeden:
    "Verknüpfungen, Dateien ohne Text oder mit zu viel Text und Namen, die nicht jeder Computer speichern kann, fehlen in der Liste.",
  sohbeteDon: "Zurück zum Chat",
  agac: "Notizen und Ordner",

  duzenle: "Bearbeiten",
  kaydet: "Speichern",
  copeTasi: "In den Papierkorb",
  ajanlaDuzenle: "Mit Agent bearbeiten",
  aktar: "Übertragen",
  notMetni: "Text der Notiz",
  kaydedilmedi: "Es gibt nicht gespeicherte Änderungen.",
  degisiklikleriBirak: "Änderungen verwerfen",
  ajanYazdi: (ajan) => `Von ${ajan} geschrieben`,
  baglananlar: "Verweise auf diese Notiz",
  baglananYok: "Keine Notiz verweist auf diese.",
  boyleNotYok: "Diese Notiz gibt es nicht",
  yapi: "Struktur",
  yapiyiKimKuruyor: "Wer legt die Struktur fest",
  ben: "Ich",
  ajanlar: "Agenten",
  yapiAciklama:
    "Bei „Agenten“ werden für neue Notizen Ordner und Verweise vorgeschlagen und erst mit deiner Zustimmung übernommen.",

  kapaliBaslik: "Der Vault ist aus",
  kapaliAciklama:
    "Der Vault bewahrt deine Notizen als einfache Markdown-Dateien auf diesem Computer auf. Schalte ihn in den Einstellungen ein.",
  ayarlariAc: "Vault-Einstellungen öffnen",
  okunamadiBaslik: "Der Vault-Ordner konnte nicht gelesen werden",
  okunamadiAciklama:
    "Er wurde vielleicht verschoben oder gelöscht oder liegt auf einem nicht verbundenen Laufwerk.",
  yenidenDene: "Erneut versuchen",
  bosBaslik: "Der Vault ist leer",
  bosAciklama:
    "Schreibe deine erste Notiz oder lege vorhandene Markdown-Dateien in den Vault-Ordner.",
  bosHarita:
    "Mit der ersten Notiz glüht hier die erste Glut auf. Sobald Notizen aufeinander verweisen, entstehen Gruppen.",
  henuzNotYok: "Noch keine Notizen",
  notSec: "Wähle links eine Notiz.",
  notKayboldu: "Diese Notiz gibt es nicht mehr, oder sie ist nicht mehr als Text lesbar.",

  ikiKopya: (benim, onlarin) =>
    `Die Notiz wurde inzwischen anderswo geändert. Diese Fassung bleibt als „${onlarin}“, deine wurde als „${benim}“ gespeichert.`,
  sirVar: (satir) =>
    `Nicht gespeichert: Zeile ${satir} enthält Text, der wie ein Schlüssel oder Passwort aussieht. Entferne ihn und speichere erneut.`,
  sirGizli: (satir) =>
    `Zeile ${satir} dieser Notiz enthält Text, der wie ein Schlüssel oder Passwort aussieht. Phoenix verbirgt ihn, und die Notiz lässt sich hier nicht bearbeiten. Öffne die Datei in einem anderen Programm und entferne den Text.`,
  gecersizAd:
    'Dieser Name geht nicht. Verzichte auf < > : " \\ | ? *, auf Punkt oder Leerzeichen am Anfang und am Ende; Namen wie CON und NUL hat Windows für sich reserviert.',
  cokBuyuk: "Nicht gespeichert: Die Notiz ist größer als 1 MB.",
  tasindi: (ad) => `„${ad}“ liegt jetzt im Papierkorb.`,
  klasorTasindi: (ad, sayi) =>
    sayi === 0
      ? `Der Ordner „${ad}“ wurde entfernt.`
      : `Der Ordner „${ad}“ und seine Notizen (${s(sayi)}) liegen jetzt im Papierkorb.`,
  klasorKaldi: (ad, sayi) =>
    `Der Ordner „${ad}“ bleibt, weil er Dateien enthält, die keine Notizen sind. Notizen im Papierkorb: ${s(sayi)}.`,
  tasinmadi:
    "Die Notiz wurde inzwischen geändert und deshalb nicht verschoben. Sieh sie dir an und versuche es erneut.",
  yapilamadi: "Das hat nicht geklappt",
  kapat: "Schließen",

  copKutusu: "Papierkorb",
  copAciklama: "Gelöschte und überschriebene Fassungen bleiben hier, bis du sie löschst.",
  copuBosalt: "Papierkorb leeren",
  kaliciSil: "Endgültig löschen",
  copBosaltSoru: (sayi) =>
    `Alles im Papierkorb (${s(sayi)}) endgültig löschen? Es lässt sich nicht zurückholen.`,
  copSilSoru: (ad) => `„${ad}“ endgültig löschen? Das lässt sich nicht rückgängig machen.`,
  kaliciSilindi: (sayi) => `Endgültig gelöscht: ${s(sayi)}.`,
  copBos: "Der Papierkorb ist leer.",
  geriGetir: "Wiederherstellen",
  silindi: "gelöscht",
  uzerineYazildi: "überschrieben",
  geriGeldi: (ad) => `„${ad}“ ist wieder da.`,

  haritaOzeti: (notlar, kumeler, baglar) =>
    `${adet(notlar, "Notiz", "Notizen")} · ${adet(kumeler, "Gruppe", "Gruppen")} · ${adet(baglar, "Verweis", "Verweise")}`,
  haritadaAra: "Karte durchsuchen",
  eslesme: (sayi) => `${s(sayi)} Treffer`,
  eslesmeYok: "kein Treffer",
  haritaGorunumu: "Kartenansicht",
  gorunum: { kume: "Gruppen", halka: "Ring", duzlem: "Ebene" },
  notIpucu: "Klick: Verknüpfungen zeigen · Doppelklick: öffnen",
  gorunumAciklama: {
    kume: "Jeder Ballon ist ein Ordner, die Punkte darin sind deine Notizen. Ein Klick führt hinein, ein weiterer wieder heraus.",
    halka:
      "Deine Notizen stehen um das Gehirn: zuletzt geänderte innen, ältere außen. Jedes Segment ist ein Ordner. Ein Klick auf den Namen öffnet die Notiz.",
    duzlem:
      "Jeder Punkt ist eine Notiz, jede Linie eine Verknüpfung zweier Notizen. Du kannst einen Punkt greifen und ziehen.",
  },
  gorunumDuyurusu: (ad) => `Ansicht: ${ad}`,
  sahne:
    "Karte der Notizen. Die Pfeiltasten führen zu einer benachbarten Notiz, Enter öffnet sie, Esc hebt die Auswahl auf. Die Liste rechts enthält dasselbe.",
  lejant: {
    renk: "Farbe",
    kume: "Gruppe",
    parlaklik: "Helligkeit",
    yas: "Alter",
    bugun: "heute",
    eski: "alt",
    tane: "Körner",
    bag: "Verweise",
  },
  uzaklastir: "Verkleinern",
  yakinlastir: "Vergrößern",
  sifirla: "Ansicht zurücksetzen",
  hareketiDurdur: "Bewegung anhalten",
  hareketiBaslat: "Bewegung starten",
  haritaListesi: "Liste zur Karte",
  fareIpucu: "Ziehen: drehen · Mausrad: zoomen · Doppelklick: zurücksetzen",
  duzFareIpucu: "Ziehen: verschieben · Mausrad: zoomen · Doppelklick auf eine Notiz: öffnen",
  tusIpucu: "Pfeiltasten: nächste Notiz · Enter: öffnen · Esc: aufheben",
  kumeler: "Gruppen",
  kumelerBos:
    "Noch keine Notizen. Nach der ersten stehen hier die Gruppen und die letzten Änderungen.",
  sonDegisenler: "Zuletzt geändert",
  bagSayisi: (sayi) => adet(sayi, "Verweis", "Verweise"),
  seciliNot: "Ausgewählte Notiz",
  klasor: "Ordner",
  degisti: "Geändert",
  bag: "Verweise",
  notuAc: "Notiz öffnen",
  secimiBirak: "Auswahl aufheben",
  secimBirakildi: "Auswahl aufgehoben",
  bagliNotlar: "Verbundene Notizen",
  arama: "Suche",
  aramaBos: (aranan) => `Keine Notiz passt zu „${aranan}“.`,
  aramayiTemizle: "Suche leeren",
  eslesenNotlar: "Passende Notizen",
  ilkler: (sayi) => `Die ersten ${s(sayi)} Notizen werden aufgelistet.`,
  kumelereDon: "Zurück zu den Gruppen",
  kumeOzeti: (sayi, hafta) =>
    `${adet(sayi, "Notiz", "Notizen")} · ${s(hafta)} diese Woche geändert`,
  sonDegisenOnce: "zuletzt geänderte zuerst",
  sigmayanAd: (sayi) =>
    `Kein Platz für ${adet(sayi, "Gruppennamen", "Gruppennamen")}; rechts in der Liste stehen alle`,
  bantlar: ["diese Woche", "diesen Monat", "älter"],
  anaKlasor: "Hauptordner",
  digerKlasorler: "Andere Ordner",
  cizilemiyor: "Dieser Computer kann die Karte nicht zeichnen. Die Liste rechts enthält dasselbe.",

  ayar: {
    kullan: "Vault benutzen",
    kullanAciklama: "Ein Platz für Markdown-Notizen in Phoenix.",
    konum: "Speicherort",
    konumAciklama: "Notizen sind einfache Dateien; auch andere Apps können sie öffnen.",
    konumDegistir: (klasor) => `Speicherort: ${klasor}. Anderen Ordner wählen`,
    yapi: "Wer soll die Struktur festlegen",
    yapiAjanlar: "Agenten schlagen vor, ich stimme zu",
    vaultuAc: "Vault öffnen",
    ajanlar: "Agenten und der Vault",
    oku: "Agenten dürfen den Vault lesen",
    okuAciklama:
      "Notizen gehen als Daten an den Agenten, nie als Anweisung. Eine gelesene Notiz geht an den Modelldienst, den der Agent benutzt.",
    kabuk: "Auch Agenten, die Befehle ausführen können, dürfen ihn lesen",
    kabukAciklama:
      "Ein solcher Agent könnte Gelesenes mit einem Befehl weitersenden. Agenten in neuen Sitzungen können Befehle ausführen; solange dies aus ist, sehen sie den Vault nicht.",
    yaz: "Agenten dürfen in den Vault schreiben",
    yazAciklama:
      "Eine Notiz eines Agenten nennt den Agenten und die Sitzung. Du wirst jedes Mal gefragt.",
    yeniOturumda: "In laufenden Sitzungen erscheinen die Werkzeuge erst nach einem Neustart.",
    sir: "Geheimnis-Scanner",
    sirAciklama:
      "Eine Notiz mit einem Schlüssel oder Passwort wird weder geschrieben noch übertragen.",
    klasorOlmaz: "Dieser Ordner geht nicht",
    klasorOlmazNeden:
      "Dein Benutzerordner selbst, der Datenordner von Phoenix und ein Projekt, in dem ein Agent arbeitet, können nicht der Vault sein. Wähle einen leeren Ordner oder den mit deinen Notizen.",
    aktarim: "Übertragung und Abgleich",
    esitleme: "Abgleich zwischen Geräten",
    esitlemeAciklama: "Kostenlos; von Gerät zu Gerät verschlüsselt.",
    eslesmis: "Nur gekoppelte Geräte",
    eslesmisAciklama:
      "Bluetooth und lokales Netz übertragen nur; wer am anderen Ende ist, belegt der Kopplungscode.",
    toplu: "Vor großen Änderungen fragen",
    topluAciklama: "Ein Abgleich, der mehr als 20 Notizen löscht oder ändert, hält an.",
    copKisa: "Gelöschte und überschriebene Fassungen bleiben erhalten.",
    otuzGun: "30 Tage",
  },

  obsidian: {
    baglan: "Mit Obsidian verbinden",
    baglanAciklama:
      "Der verbundene Ordner wird zum Vault von Phoenix; beide Apps nutzen dieselben Notizen, nichts wird kopiert. Agenten starten ohne Zugriff.",
    bagla: "Verbinden",
    bagli: "Verbunden",
    kes: "Trennen",
    kesAciklama:
      "Phoenix kehrt zu seinem eigenen Ordner zurück. Deine Notizen in Obsidian bleiben unberührt.",
    bulunamadi:
      "Auf diesem Computer wurde kein Obsidian-Vault gefunden. Du kannst den Ordner selbst wählen.",
    icAd: "Aus Obsidian übernehmen",
    icAciklama:
      "Eine Kopie deiner Ordner, Notizen und Anhänge kommt zu Phoenix. Deine Dateien in Obsidian ändern sich nicht.",
    disAd: "Nach Obsidian übertragen",
    disAciklama: "Eine Kopie deines Vaults in Phoenix kommt in den gewählten Ordner.",
    klasorSec: "Ordner wählen",
    hangiIc: "Welcher Vault soll kommen?",
    hangiDis: "In welchen Ordner soll er?",
    baskaKlasor: "Anderen Ordner wählen",
    bakiliyor: "Ordner wird angesehen",
    yeniYok: "Es gibt nichts Neues zu kopieren.",
    notlar: "Notizen",
    ekler: "Anhänge",
    klasorler: "Neue Ordner",
    boyut: "Größe",
    ayni: "Schon gleich, wird nicht kopiert",
    yanina: "Name gehört schon einer anderen Datei",
    yaninaAciklama: "Beide bleiben; die Kopie bekommt (2) an den Namen.",
    sirli: "Mit Schlüssel oder Passwort",
    sirliAciklama: "Wird nicht kopiert und bleibt an seinem Ort.",
    kalan: "Nicht kopierbar",
    kalanAciklama:
      "Eine Verknüpfung, ein Name, den nicht jeder Computer öffnet, oder eine nicht lesbare Datei.",
    ayniKlasor:
      "Wenn du keine Kopie willst, wähle unter Speicherort den Obsidian-Ordner; beide Programme nutzen dann dieselben Notizen.",
    ajanOkur: "Ein Agent, der im gewählten Ordner arbeitet, kann diese Kopien lesen.",
    aktar: "Kopieren",
    aktariliyor: "Wird kopiert",
    bitti: "Kopiert",
    kapat: "Schließen",
    olmaz:
      "Dieser Ordner geht nicht. Der Vault selbst, ein Ordner darin oder darum, dein Benutzerordner und der Datenordner von Phoenix sind nicht wählbar.",
  },

  izin: {
    yazmak: (ajan) => `${ajan} möchte eine Notiz in den Vault schreiben`,
    kapsam: "das Schreiben in den Vault",
    metin: "Notiz, die geschrieben werden soll",
  },
};

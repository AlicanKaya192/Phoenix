import type { YedekMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("de");
const adet = (sayi: number, tek: string, cok: string) => `${s(sayi)} ${sayi === 1 ? tek : cok}`;

export const de: YedekMetinleri = {
  goruntuler: "Snapshots",
  sonYedek: (zaman) => `Letzte Sicherung: ${zaman}`,
  yedekYok: "Noch keine Sicherung",
  toplam: (sayi, boyut) => `${adet(sayi, "Sicherung", "Sicherungen")}, ${boyut}`,
  oturum: (sayi) => adet(sayi, "Sitzung", "Sitzungen"),
  simdiYedekle: "Jetzt sichern",
  yedekleniyor: "Wird gesichert…",
  bakiliyor: "Sicherungen werden angesehen…",
  yenidenDene: "Erneut versuchen",
  bos: "Wähle einen Ordner und klicke auf „Jetzt sichern“; die Sicherungen erscheinen hier.",
  temiz: "sauber",
  taramaTemiz: "Suche nach Geheimnissen ohne Fund",
  taranmadi: "nicht geprüft",
  taramaKapaliydi: "Ohne Suche nach Geheimnissen erstellt",
  sifresiz: "unverschlüsselt",
  yazilmadi: "nicht geschrieben",
  yazilmadiNeden: (yer) =>
    `Nicht geschrieben · Geheimnisse an ${adet(yer, "Stelle", "Stellen")} gefunden`,
  acilmiyor: "öffnet nicht",
  oncekiDurum: "Stand vor einer Wiederherstellung",
  bulguyuGor: "Fund ansehen",
  geriYukle: "Wiederherstellen",

  hedefGrubu: "Ziel der Sicherung",
  klasor: "Ordner",
  klasorAciklama: "Sicherungen landen nur hier. Phoenix löscht alte nie.",
  klasorYok: "Nicht gewählt. Ohne Ordner wird nichts geschrieben.",
  klasorSec: "Ordner wählen",
  klasoruDegistir: (yol) => `Ordner ändern: ${yol}`,
  uzakGonder: "An entferntes Repository senden",
  uzakAciklama:
    "Jede neue verschlüsselte Sicherung geht auch an das Git-Repository deiner Wahl. Nichts wird je überschrieben.",
  uzakUyari: "Ist das an, verlässt die verschlüsselte Sicherung bei jedem Lauf diesen Computer.",
  depoAdresi: "Adresse des Repositorys",
  depoAciklama:
    "Eine https://- oder SSH-Adresse. Das Git auf diesem Computer meldet sich an; schreib kein Passwort hierher.",
  adresiKaydet: "Adresse speichern",
  sonGonderim: (zaman: string) => `Zuletzt gesendet: ${zaman}.`,
  adresSorunu: {
    not_an_address: "Das ist keine Repository-Adresse. Schreib sie als https://… oder git@…:….",
    holds_sign_in:
      "In der Adresse steht ein Benutzername oder ein Passwort. Nimm es heraus; Git meldet sich an.",
  },
  gonderimSorunu: {
    off: "Das Senden ist aus, oder es gibt keine Repository-Adresse.",
    gone: "Die Sicherung ist nicht mehr da.",
    unencrypted:
      "Eine unverschlüsselte Sicherung wird nicht gesendet. Schalte die Verschlüsselung ein und sichere noch einmal.",
    no_git: "Auf diesem Computer wurde kein Git gefunden.",
    not_taken:
      "Das Repository hat nicht geantwortet oder die Sicherung nicht angenommen. Prüfe die Adresse, die Git-Anmeldung und die Größengrenze des Repositorys.",
  },
  gonderiliyor: "Wird an das Repository gesendet…",
  gonderildi: (dal: string) => `Sicherung geschrieben und an das Repository gesendet: ${dal}`,
  gonderilemedi: "Die Sicherung wurde geschrieben, aber nicht gesendet",
  adresKaydedilemedi: "Die Adresse wurde nicht gespeichert",

  koruma: "Schutz",
  sirTaramasi: "Suche nach Geheimnissen",
  sirAciklama:
    "Eine Sicherung mit einem Geheimnis wird nicht geschrieben; du siehst, wo es steht, nicht was.",
  sifreleme: "Verschlüsselung",
  sifrelemeAciklama:
    "Nur der Schlüssel dieses Computers öffnet die Sicherung. Ist das aus, kann jeder die Datei lesen, der sie hat.",
  baskaBilgisayar: "Auf einem anderen Computer wiederherstellen",
  baskaAciklama:
    "Exportiere den Schlüssel und bewahre ihn getrennt auf. Zum Wiederherstellen brauchst du den Ordner und diesen Schlüssel.",
  anahtarAktar: "Schlüssel exportieren",
  aktarildi: (zaman) => `Zuletzt exportiert: ${zaman}.`,

  icerik: "Was in der Sicherung ist",
  girenler: "Enthalten",
  girenListesi: [
    "Die Aufzeichnung aller Sitzungen",
    "Einstellungen und Berechtigungsregeln",
    "Deine Agenten und selbst geschriebene Regeln",
  ],
  girmeyenler: "Nicht enthalten",
  girmeyenListesi: [
    "Werte im Schlüsselbund und Anmeldedateien der CLIs",
    "Projektdateien und Kontrollpunkte",
    "Vault-Notizen: sie liegen in ihrem eigenen Ordner; sichere ihn separat",
    "Sprache, Aussehen und Tastenkürzel, Hintergrundbild und Klingelton",
  ],

  yer: {
    missing:
      "Der Ordner ist nicht da. Liegt er auf einem USB-Stick, stecke ihn ein, oder wähle einen anderen Ordner.",
    phoenix_data:
      "Das ist Phoenix' eigener Ordner. Geht die Aufzeichnung kaputt, ist auch die Sicherung weg; wähle einen anderen Ort.",
    git_folder:
      "In den .git-Ordner eines Projekts wird nicht gesichert. Wähle einen anderen Ordner.",
    vault: "Das liegt im Vault, dort sind nur Notizen. Wähle einen anderen Ordner.",
    holds_key:
      "In diesem Ordner liegt ein exportierter Schlüssel. Sicherung und Schlüssel gehören nicht an einen Ort.",
    holds_backups:
      "In diesem Ordner liegen Sicherungen. Der Schlüssel wird nicht daneben geschrieben.",
    project:
      "In diesem Projekt arbeiten Agenten und könnten den Schlüssel lesen. Wähle einen anderen Ordner.",
    unwritable:
      "In den Ordner konnte nicht geschrieben werden. Er ist vielleicht voll oder schreibgeschützt.",
  },
  sorun: {
    gone: "Die Sicherung oder ihr Ordner ist nicht mehr da.",
    other_key:
      "Der probierte Schlüssel öffnet diese Sicherung nicht. Sie wurde mit einem anderen erstellt, oder die Datei wurde verändert.",
    not_a_key_file: "Die gewählte Datei ist kein Phoenix-Schlüssel.",
    newer: "Sie stammt von einem neueren Phoenix. Aktualisiere zuerst Phoenix.",
    damaged:
      "Die Datei ist beschädigt oder wurde nachträglich verändert. Sie wird nicht wiederhergestellt.",
  },
  parca: {
    permissions: "Berechtigungen",
    kept_answers: "Gespeicherte Freigaben",
    agent_limits: "Gleichzeitig arbeitende Agenten",
    agents: "Agenten",
    guidelines: "Regeln",
    workspace: "Sitzungseinstellungen",
    local_models: "Lokale Modelle",
    model_routing: "Regeln für die Modellwahl",
    mcp_servers: "MCP-Server",
    routines: "Geplante Aufgaben",
    vault: "Vault-Einstellungen",
    memory: "Gedächtnis",
    session_list: "Sitzungsliste",
    task_boards: "Aufgabenkarten",
    rooms: "Nachrichten und Notizen der Räume",
    other: "Andere Einstellungen",
  },
  kapanan: {
    shell_commands: () => "Shell-Befehle ohne Nachfrage",
    file_changes: () => "Dateien ohne Nachfrage ändern",
    codex: () => "Gelockerte Berechtigungen von Codex",
    allow_rules: (sayi) => adet(sayi, "Befehlsregel, die erlaubt", "Befehlsregeln, die erlauben"),
    keeping_answers: () => "Regeln aus der Berechtigungskarte speichern",
    computer: () => "Agenten, die den Computer benutzen",
    secret_files: () => "Dateien mit Schlüsseln und Passwörtern ohne Rückfrage lesen",
    kept_closed: (sayi) =>
      adet(sayi, "für Agenten aufgehobene Sperre", "für Agenten aufgehobene Sperren"),
    spoken_harm: () =>
      "Per Sprache Verlangtes ohne Rückfrage ausführen, auch wenn es sich nicht rückgängig machen lässt",
    spoken_search: () => "Deinen eigenen Hook bei Websuchen im gesprochenen Chat überspringen",
    kept_answers: (sayi) => adet(sayi, "gespeicherte Freigabe", "gespeicherte Freigaben"),
    agent_permissions: (sayi) =>
      `Weitere Berechtigungen als heute für ${adet(sayi, "Agenten", "Agenten")}`,
    role_limits: (sayi) => `Weitere Grenzen als heute für ${adet(sayi, "Rolle", "Rollen")}`,
    vault_for_agents: () => "Vault für Agenten offen",
    memory_for_agents: () => "Gedächtnis für Agenten offen",
    memories: (sayi) =>
      `${adet(sayi, "Gedächtniseintrag", "Gedächtniseinträge")} ohne deine Zustimmung`,
    rooms: (sayi) => `${adet(sayi, "geöffneter Raum", "geöffnete Räume")}`,
    moving_chats: () => "Chat zu einem anderen Anbieter verschieben",
    skill_suggestions: () => "Skill-Vorschläge der Agenten",
    local_models: () => "Lokale Modelle suchen und nutzen",
    model_routing: () => "Modellwahl durch Regeln",
    mcp_servers: (sayi) => adet(sayi, "eingeschalteter MCP-Server", "eingeschaltete MCP-Server"),
    routines: (sayi) =>
      adet(sayi, "eingeschaltete geplante Aufgabe", "eingeschaltete geplante Aufgaben"),
    unknown: (sayi) =>
      `${adet(sayi, "Einstellung", "Einstellungen")}, die diese Version nicht kennt`,
  },

  geriYukleBaslik: (zaman) => `Wiederherstellen · ${zaman}`,
  once: "Zuerst",
  yedekAlinir: "Der jetzige Stand wird gesichert",
  silinmez: "Keine Datei wird gelöscht",
  degisecekler: "Was sich ändert",
  eklenir: (sayi) => (sayi === 1 ? "1 Sitzung kommt dazu" : `${s(sayi)} Sitzungen kommen dazu`),
  cikar: (sayi) =>
    sayi === 1
      ? "1 Sitzung verlässt die Liste und bleibt in der Sicherung von eben"
      : `${s(sayi)} Sitzungen verlassen die Liste und bleiben in der Sicherung von eben`,
  oturumlar: "Sitzungen",
  degisir: "ändert sich",
  degismez: "Sitzungen und Einstellungen bleiben gleich.",
  kapaliGelecekler: "Kommt ausgeschaltet zurück · wirkt erst, wenn du es wieder einschaltest",
  kapali: "aus",
  yedekBilgisi: (surum, oturumlar) => `Mit Phoenix ${surum} erstellt, ${oturumlar}`,
  yedegeBakiliyor: "Die ganze Sicherung wird geprüft…",
  yenidenBaslar: "Phoenix startet neu und öffnet sich mit dem Stand der Sicherung.",
  geriYukleniyor: "Wird vorbereitet…",
  anahtarGerek:
    "Diese Sicherung wurde mit einem anderen Schlüssel erstellt. Wähle die Schlüsseldatei, die du dort exportiert hast.",
  anahtarSec: "Schlüsseldatei wählen",
  mesgul:
    "Ein Agent arbeitet gerade. Versuche es erneut, wenn er fertig ist oder du ihn angehalten hast.",
  degisti:
    "Die Sicherung oder die Einstellungen haben sich inzwischen geändert. Sieh dir den neuen Stand an und bestätige erneut.",
  saklanamadi:
    "Der jetzige Stand konnte nicht gesichert werden, deshalb wurde nichts wiederhergestellt.",
  iptal: "Abbrechen",
  kapat: "Schließen",

  hazir: "Die Wiederherstellung ist bereit",
  hazirAciklama:
    "Sie gilt, sobald Phoenix neu startet. Was bis dahin geschrieben wird, fehlt im wiederhergestellten Stand.",
  yenidenBaslat: "Neu starten",
  baslatilamadi:
    "Phoenix konnte sich nicht neu starten. Beende es über das Symbol in der Taskleiste und öffne es wieder.",

  bulguBaslik: "Sicherung nicht geschrieben",
  bulguAciklama:
    "Die Aufzeichnung enthält Text, der wie ein Schlüssel oder Passwort aussieht. Unten steht, wo; der Inhalt wird nicht gezeigt.",
  bulgular: "Fundstellen",
  olay: (sira) => `Ereignis ${s(sira)}`,
  adsiz: "Sitzung ohne Titel",
  ayar: "Einstellung",
  bulguDaha: (sayi) => `${adet(sayi, "weitere Stelle", "weitere Stellen")}`,
  neYapmali: "Was du tun kannst",
  gercekse: "Ist es ein echter Schlüssel, ersetze ihn dort, wo du ihn bekommen hast.",
  gizleAciklama:
    "Sicherst du mit verdeckten Stellen, stehen dort in der Sicherung Punkte. Die Aufzeichnung in Phoenix bleibt gleich.",
  gizleyerek: "Verdeckt sichern",
  gizleyerekGeri: "Verdeckt sichern und wiederherstellen",

  anahtarUyari:
    "Diese Datei ist der Schlüssel zu deinen Sicherungen. Wer sie und eine Sicherung hat, kann alle deine Sitzungen lesen.",
  anahtarNerede:
    "Bewahre sie getrennt von den Sicherungen auf, zum Beispiel auf einem anderen Stick.",
  anahtarBesideDegil: "Sie kommt in keinen Ordner mit Sicherungen",
  anahtarGosterilmez: "Ihr Wert wird nirgends angezeigt",
  anahtarYaz: "Ordner wählen und schreiben",
  anahtarYazildi: (dosya) => `Schlüssel geschrieben: ${dosya}`,

  okunamadi: "Sicherungen konnten nicht gelesen werden",
  yedeklenemedi: "Keine Sicherung erstellt",
  ozenDegismedi: "Diese Einstellung wurde nicht geändert",
  klasorOlmaz: "Dieser Ordner geht nicht",
  geriYuklenemedi: "Nicht wiederhergestellt",
  anahtarYazilamadi: "Schlüssel nicht geschrieben",
  yazildi: (dosya) => `Sicherung geschrieben: ${dosya}`,
};

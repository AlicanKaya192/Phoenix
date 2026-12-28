import type { KapsayiciMetinleri } from "./tr";

export const de: KapsayiciMetinleri = {
  baslik: "Im Container ausführen",
  ayar: "Agenten im Container ausführen",
  aciklama:
    "Der Agent jedes neuen Chats öffnet sich in einem eigenen Docker-Container und sieht deine Dateien außerhalb des Projektordners nicht. Ältere Chats laufen dort weiter, wo sie begonnen haben.",
  motor: {
    missing:
      "Docker wurde auf diesem Computer nicht gefunden. Nach der Installation kannst du dies wählen.",
    not_running: "Docker ist installiert, läuft aber nicht. Öffne Docker und prüfe dann erneut.",
    windows_containers:
      "Docker ist auf Windows-Container eingestellt. Wechsle im Docker-Menü zu Linux-Containern.",
  },
  yenidenDenetle: "Erneut prüfen",
  uyari:
    "Ein Container ist keine vollständige Isolation: Er teilt sich den Kernel mit anderen Containern. Der Agent kann in den Projektordner schreiben und die von dir erlaubten Adressen erreichen.",
  imaj: {
    missing: "Sein Container ist nicht bereit. Docker lädt etwa 1 GB herunter.",
    building: "Wird vorbereitet; das kann einige Minuten dauern.",
    failed: "Konnte nicht vorbereitet werden.",
    ready: "Sein Container ist bereit.",
  },
  hazirla: "Vorbereiten",
  yenidenDene: "Erneut versuchen",
  hazirlaniyor: "Wird vorbereitet…",
  giris: (ajan: string) => `Wie ${ajan} sein Modell erreicht`,
  girisYollari: { key: "API-Schlüssel", own: "Eigene Anmeldung" },
  girisAciklama: {
    key: "Der Schlüssel gelangt nie in den Container; Phoenix fügt ihn außerhalb jeder Anfrage hinzu. Du zahlst nach Verbrauch.",
    own: "Du meldest dich einmal im Container mit deinem Abo an. Die Anmeldung bleibt dort, wo der Agent sie lesen könnte.",
  },
  anahtar: "API-Schlüssel",
  anahtarVar: "Ein Schlüssel ist gespeichert. Er liegt im Schlüsselspeicher des Betriebssystems.",
  anahtarYok: "Noch kein Schlüssel; ohne ihn startet der Agent nicht.",
  kaydet: "Speichern",
  kaldir: "Entfernen",
  girisYap: "Im Terminal anmelden",
  girisDurumu: {
    var: "Im Container angemeldet.",
    yok: "Im Container nicht angemeldet.",
    bilinmiyor: "Der Anmeldestatus erscheint, sobald der Container bereit ist.",
  },
  cikis: "Adressen, die der Container erreicht",
  cikisBos:
    "Die Liste ist leer: Der Agent erreicht nur sein Modell. Websuche, Seitenlesen und Paket-Downloads sind aus.",
  cikisDolu:
    "Neben seinem Modell erreicht der Agent nur diese Adressen. Die eigene Websuche des Modells begrenzt diese Liste nicht.",
  adres: "Adresse",
  adresIpucu: "Beispiel: pypi.org",
  ekle: "Hinzufügen",
  adresiKaldir: (adres: string) => `Entfernen: ${adres}`,
  neler:
    "Git-Hooks und Git-Konfiguration sowie die Ordner .claude, .codex und .gemini sind im Container schreibgeschützt. Ein Agent im Container kann deinen Computer, deinen Browser und deine MCP-Server nicht benutzen. Gemini und Plugin-Agenten laufen nicht im Container.",
  temizle: "Container-Dateien löschen",
  temizleAciklama:
    "Löscht die vorbereiteten Container, die Anmeldungen darin und den Agentenverlauf der Chats, die dort begonnen haben.",
  sil: "Löschen",
  temizlensinMi: "Container-Dateien löschen?",
  temizleNe:
    "Dort begonnene Chats bleiben in Phoenix lesbar, aber der Agent kann sie nicht fortsetzen. Das lässt sich nicht rückgängig machen.",
  vazgec: "Abbrechen",
  okunamadi: "Die Container-Einstellung konnte nicht gelesen werden",
  degismedi: "Die Container-Einstellung wurde nicht geändert",
  sorun: {
    bad_host:
      "Das ist kein Domainname. Schreib nur den Namen, zum Beispiel pypi.org; keine IP-Adressen.",
    too_many_hosts: "Die Liste ist voll. Entferne zuerst eine Adresse, die du nicht brauchst.",
    bad_key: "Das sieht nicht wie ein API-Schlüssel aus.",
    vault_failed: "Der Schlüsselspeicher des Betriebssystems hat nicht geantwortet.",
    not_this_agent: "Dieser Agent läuft nicht im Container.",
    no_engine: "Docker läuft nicht.",
    image_missing: "Bereite zuerst den Container vor.",
    engine_failed:
      "Docker konnte das nicht ausführen. Schließe zuerst Chats, die den Container noch benutzen.",
  },
  isaret: "Im Container",
  isaretNotu: "Der Agent dieses Chats läuft in einem Docker-Container.",
  baslamadi: "Der Agent konnte nicht im Container starten",
  engel: {
    not_this_agent:
      "Dieser Agent läuft nicht im Container. Wähle Claude oder Codex oder schalte den Container unter Einstellungen → Sicherheit und Berechtigungen aus.",
    no_engine:
      "Docker läuft nicht. Öffne Docker oder schalte den Container unter Einstellungen → Sicherheit und Berechtigungen aus.",
    image_missing:
      "Sein Container ist nicht bereit. Bereite ihn unter Einstellungen → Sicherheit und Berechtigungen vor.",
    sign_in_missing:
      "Die Anmeldung im Container fehlt. Füge unter Einstellungen → Sicherheit und Berechtigungen einen Schlüssel hinzu oder melde dich an.",
    not_started:
      "Docker konnte den Container nicht öffnen. Prüfe, ob Docker läuft, und versuche es erneut.",
  },
};

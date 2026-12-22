import type { YerelMetinleri } from "./tr";

const modelle = (n: number) => (n === 1 ? "1 Modell" : `${n} Modelle`);

export const de: YerelMetinleri = {
  ad: "Lokal",
  urun: "Lokale Modelle",
  burada: "Auf diesem Computer",
  acikModel: (n) => `${modelle(n)} an`,
  kotaYok: "kein Kontingent",
  modelVeSunucu: (n, sunucular) => `${modelle(n)} · ${sunucular}`,
  bulunamadiKisa: "kein Modell gefunden",
  kapaliKisa: "Suche ist aus",
  acikYokKisa: "kein Modell an",
  araniyor: "Suche läuft",
  bulunamadi: "Kein lokales Modell gefunden",
  bulunamadiAciklama:
    "Phoenix sieht nur auf diesem Computer (127.0.0.1) nach: Ollama, LM Studio, llama.cpp, vLLM und Jan. Starte den Server und suche erneut.",
  kapali: "Die Suche nach lokalen Modellen ist aus",
  kapaliDurum: "Aus",
  kapaliAciklama:
    "Bisher wurde kein Server geprüft. Ist die Suche an, werden nur Server auf diesem Computer (127.0.0.1) geprüft.",
  ara: "Lokale Modelle suchen",
  acikYok: "Kein lokales Modell ist an",
  acikYokAciklama: (n) =>
    `${modelle(n)} gefunden. Schalte das gewünschte ein; an ein ausgeschaltetes Modell wird nichts gesendet.`,
  modelSec: "Modell wählen",
  bulundu: (n) => `${modelle(n)} gefunden`,
  kartBulunamadi:
    "Weder Ollama noch LM Studio läuft. Es werden nur Server auf diesem Computer geprüft.",
  hazirMetni:
    "Phoenix sendet deine Texte nur an den Server auf diesem Computer. Das Modell chattet nur und nutzt keine Werkzeuge.",
  basla: "Mit lokalem Modell starten",
  ipucu: (proje) => `${proje} · nur Chat, keine Werkzeuge · Enter sendet`,
  kullanilamiyor:
    "Dieses lokale Modell ist nicht an. Du kannst es unter „Konten und Modelle“ einschalten.",
  ucretsiz: "Lokale Modelle sind kostenlos",
  bildirimler: {
    server_unreachable:
      "Der Modellserver antwortet nicht. Starte ihn und sende deine Nachricht erneut; die Sitzung bleibt offen.",
    model_missing: "Der Server läuft, bietet dieses Modell aber nicht mehr an.",
    refused:
      "Der Server hat die Anfrage abgelehnt. Vielleicht passt das Modell nicht in den Speicher.",
    cut_short: "Die Verbindung brach ab, bevor die Antwort fertig war; was ankam, steht oben.",
    unreadable: "Der Server hat etwas Unlesbares gesendet; die Antwort endet hier.",
    empty: "Das Modell hat leer geantwortet.",
    length_limit:
      "Die Antwort wurde an der Längengrenze abgeschnitten. Du kannst um die Fortsetzung bitten.",
    context_full:
      "Schon diese Nachricht allein ist zu lang für das Modell. Kürze sie und sende sie erneut.",
    history_shortened:
      "Das Gespräch passte nicht in das Modell; die ältesten Nachrichten flossen nicht in diese Antwort ein.",
    tool_call_ignored:
      "Das Modell wollte ein Werkzeug nutzen. Lokale Modelle können das nicht; nichts wurde ausgeführt.",
  },
};

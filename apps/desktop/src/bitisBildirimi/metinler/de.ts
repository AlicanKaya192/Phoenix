import type { BitisMetinleri } from "./tr";

export const de: BitisMetinleri = {
  baslik: "Abschlussmeldung",
  ayar: "Eine Adresse benachrichtigen, wenn ein Lauf endet",
  aciklama:
    "Nach jedem Lauf geht eine kleine Nachricht an die Adresse, die du angibst, etwa für deinen eigenen Dienst für Handymeldungen oder Hausautomation.",
  adresYok: "Speichere zuerst eine Adresse.",
  adres: "Adresse",
  adresAciklama: "Wohin die Nachricht geht. Nur https.",
  yer: "https://beispiel.example/phoenix",
  kaydet: "Speichern",
  degistir: "Ändern",
  vazgec: "Abbrechen",
  kaldir: "Entfernen",
  gonderilen: "Was gesendet wird",
  not: "Nichts Geschriebenes wird gesendet. Weiterleitungen werden nicht verfolgt, Adressen im internen Netz abgelehnt. Die Adresse liegt im Schlüsselbund des Betriebssystems und wird nicht mehr angezeigt.",
  dene: "Test senden",
  degismedi: "Die Abschlussmeldung wurde nicht geändert",
  okunamadi: "Die Abschlussmeldung konnte nicht gelesen werden",
  politika: "Die Richtlinie schaltet die Abschlussmeldung aus.",
  sonuclar: {
    delivered: "zugestellt",
    redirected: "der Server hat an eine andere Adresse weitergeleitet, der nicht gefolgt wurde",
    not_found: "die Adresse wurde nicht gefunden",
    inner_network: "die Adresse führt ins interne Netz; nichts wurde gesendet",
    unreachable: "keine Antwort",
    address_lost:
      "die Adresse konnte nicht aus dem Schlüsselbund gelesen werden; speichere sie erneut",
  },
  kabulEdilmedi: (kod) => `der Server hat sie nicht angenommen (HTTP ${kod})`,
  son: (sonuc, zaman) => `Letzte Nachricht: ${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt das nicht.",
    vault_failed: "Der Schlüsselbund des Betriebssystems hat nicht geantwortet.",
    no_address: "Speichere zuerst eine Adresse.",
    not_https: "Die Adresse muss mit https:// beginnen.",
    not_understood: "Das ist keine Webadresse, oder sie enthält ein nicht erlaubtes Zeichen.",
    inner_network:
      "Diese Adresse gehört zum internen Netz oder zu diesem Computer. Nur Adressen im Internet werden angenommen.",
  },
};

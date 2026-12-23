import { kisaSayi } from "../../ortak/sayi";
import type { TasimaMetinleri } from "./tr";

export const de: TasimaMetinleri = {
  ayar: "Chat zu einem anderen Anbieter verschieben",
  ayarAciklama:
    "Wenn aktiv, kannst du einen Chat zwischen Claude, Codex und Gemini verschieben. Den Text siehst du immer vorher.",
  acBasligi: "Verschieben von Chats einschalten",
  uyari: "Der gewählte Chatverlauf wird an den Dienst eines anderen Anbieters gesendet.",
  koruma: "Schutz",
  korumaOnay: "Nichts wird gesendet, bevor du den Text gesehen und bestätigt hast",
  korumaSir: "Text, der wie ein Schlüssel oder Passwort aussieht, wird vorher verdeckt",
  korumaIz: "Gedankengänge und Werkzeugausgaben gehen nie mit",
  ac: "Einschalten",
  iptal: "Abbrechen",
  kapat: "Schließen",
  baslik: (ad) => `Chat zu ${ad} verschieben`,
  kapaliGelir: "Diese Funktion ist in den Einstellungen zunächst aus",
  hazirlaniyor: "Text wird vorbereitet …",
  gidecekler: "Was gesendet wird",
  tamMetin: "Der ganze Text, der gesendet wird",
  sen: "Du",
  mesajDaha: (sayi) => (sayi === 1 ? "1 weitere Nachricht" : `${sayi} weitere Nachrichten`),
  tamaminiGoster: "Alles zeigen",
  dahaAz: "Weniger zeigen",
  toplam: (mesaj, token) =>
    `${mesaj} ${mesaj === 1 ? "Nachricht" : "Nachrichten"} · etwa ${kisaSayi(token)} Token`,
  sirTaramasi: "Suche nach Geheimnissen",
  maskelendi: (satir) =>
    `${satir} ${satir === 1 ? "Zeile" : "Zeilen"} verdeckt: sieht wie ein Schlüssel aus`,
  sirYok: "keine Zeile musste verdeckt werden",
  uzunSohbet: "Langer Chat",
  disaridaKalan: (sayi) =>
    sayi === 1
      ? "die älteste Nachricht geht nicht mit"
      : `die ${sayi} ältesten Nachrichten gehen nicht mit`,
  kisaltilan: (sayi) =>
    sayi === 1
      ? "von 1 langen Nachricht geht nur der Anfang mit"
      : `von ${sayi} langen Nachrichten geht nur der Anfang mit`,
  tasinmayanlar:
    "Gedankengänge und Werkzeugzustand gehen nicht mit; je eine Zeile sagt, welches Werkzeug woran gearbeitet hat.",
  tasi: "Verschieben",
  tasiniyor: "Wird verschoben …",
  degisti:
    "Der Chat hat sich inzwischen geändert, es wurde nichts gesendet. Der Text ist neu; sieh ihn dir noch einmal an.",
  hazirlanamadi: "Der Text konnte nicht vorbereitet werden. Es wurde nichts gesendet.",
  baslatilamadi: (ad) => `${ad} konnte nicht gestartet werden. Es wurde nichts gesendet.`,
  gelen: (ad) => `Von ${ad} verschobener Chat`,
  araclar: (ad) => `${ad} · Werkzeuge`,
  eskisiDuruyor: "Der frühere Chat bleibt, wie er war; dies ist die verschobene Kopie.",
};

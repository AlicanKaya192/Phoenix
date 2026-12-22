import { kisaSayi } from "../../ortak/sayi";
import type { TasimaMetinleri } from "./tr";

export const en: TasimaMetinleri = {
  ayar: "Move a chat to another provider",
  ayarAciklama:
    "When on, you can move a chat from Claude to Codex and the other way round. You always see the text first.",
  acBasligi: "Turn on moving chats",
  uyari: "The chat history you pick is sent to another provider's service.",
  koruma: "Protection",
  korumaOnay: "Nothing is sent until you have seen the text and agreed",
  korumaSir: "Text that looks like a key or a password is hidden first",
  korumaIz: "Reasoning and tool output never go",
  ac: "Turn on",
  iptal: "Cancel",
  kapat: "Close",
  baslik: (ad) => `Move the chat to ${ad}`,
  kapaliGelir: "This feature is off by default in Settings",
  hazirlaniyor: "Preparing the text…",
  gidecekler: "What goes",
  tamMetin: "The whole text that goes",
  sen: "You",
  mesajDaha: (sayi) => (sayi === 1 ? "1 more message" : `${sayi} more messages`),
  tamaminiGoster: "Show all",
  dahaAz: "Show less",
  toplam: (mesaj, token) =>
    `${mesaj} ${mesaj === 1 ? "message" : "messages"} · about ${kisaSayi(token)} tokens`,
  sirTaramasi: "Secret scan",
  maskelendi: (satir) =>
    `${satir} ${satir === 1 ? "line" : "lines"} hidden: text that looks like a key`,
  sirYok: "no line had to be hidden",
  uzunSohbet: "Long chat",
  disaridaKalan: (sayi) =>
    sayi === 1 ? "the oldest message does not go" : `the ${sayi} oldest messages do not go`,
  kisaltilan: (sayi) =>
    sayi === 1
      ? "only the beginning of 1 long message goes"
      : `only the beginning of ${sayi} long messages goes`,
  tasinmayanlar: "Reasoning and tool state do not move; one line says which tool worked on what.",
  tasi: "Move",
  tasiniyor: "Moving…",
  degisti: "The chat changed meanwhile and nothing was sent. The text is new; look at it again.",
  hazirlanamadi: "The text could not be prepared. Nothing was sent.",
  baslatilamadi: (ad) => `${ad} could not be started. Nothing was sent.`,
  gelen: (ad) => `Chat moved from ${ad}`,
  araclar: (ad) => `${ad} · tools`,
  eskisiDuruyor: "The earlier chat stays as it was; this is the copy that moved.",
};

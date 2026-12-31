import type { TasimaMetinleri } from "./tr";

export const ptBR: TasimaMetinleri = {
  sen: "Você",
  tamaminiGoster: "Mostrar tudo",
  dahaAz: "Mostrar menos",
  disaridaKalan: (sayi) =>
    sayi === 1 ? "a mensagem mais antiga não vai" : `as ${sayi} mensagens mais antigas não vão`,
  gelen: (ad) => `Conversa movida do ${ad}`,
  araclar: (ad) => `${ad} · ferramentas`,
  eskisiDuruyor: "A conversa anterior continua como estava; esta é a cópia movida.",
};

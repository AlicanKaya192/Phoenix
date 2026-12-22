import { kisaSayi } from "../../ortak/sayi";
import type { TasimaMetinleri } from "./tr";

export const ptBR: TasimaMetinleri = {
  ayar: "Mover a conversa para outro provedor",
  ayarAciklama:
    "Quando ativado, você pode mover uma conversa do Claude para o Codex e vice-versa. Você sempre vê o texto antes.",
  acBasligi: "Ativar a mudança de conversas",
  uyari: "O histórico escolhido é enviado ao serviço de outro provedor.",
  koruma: "Proteção",
  korumaOnay: "Nada é enviado antes de você ver e aceitar o texto",
  korumaSir: "O que parece chave ou senha é ocultado antes",
  korumaIz: "O raciocínio e a saída das ferramentas nunca vão",
  ac: "Ativar",
  iptal: "Cancelar",
  kapat: "Fechar",
  baslik: (ad) => `Mover a conversa para o ${ad}`,
  kapaliGelir: "Este recurso vem desativado nas Configurações",
  hazirlaniyor: "Preparando o texto…",
  gidecekler: "O que vai",
  tamMetin: "O texto completo que vai",
  sen: "Você",
  mesajDaha: (sayi) => (sayi === 1 ? "mais 1 mensagem" : `mais ${sayi} mensagens`),
  tamaminiGoster: "Mostrar tudo",
  dahaAz: "Mostrar menos",
  toplam: (mesaj, token) =>
    `${mesaj} ${mesaj === 1 ? "mensagem" : "mensagens"} · cerca de ${kisaSayi(token)} tokens`,
  sirTaramasi: "Busca de segredos",
  maskelendi: (satir) =>
    `${satir} ${satir === 1 ? "linha oculta" : "linhas ocultas"}: texto em forma de chave`,
  sirYok: "nenhuma linha precisou ser oculta",
  uzunSohbet: "Conversa longa",
  disaridaKalan: (sayi) =>
    sayi === 1 ? "a mensagem mais antiga não vai" : `as ${sayi} mensagens mais antigas não vão`,
  kisaltilan: (sayi) =>
    sayi === 1
      ? "só o começo de 1 mensagem longa vai"
      : `só o começo de ${sayi} mensagens longas vai`,
  tasinmayanlar:
    "O raciocínio e o estado das ferramentas não são movidos; uma linha diz qual ferramenta trabalhou em quê.",
  tasi: "Mover",
  tasiniyor: "Movendo…",
  degisti:
    "A conversa mudou nesse meio-tempo e nada foi enviado. O texto foi atualizado; confira de novo.",
  hazirlanamadi: "Não foi possível preparar o texto. Nada foi enviado.",
  baslatilamadi: (ad) => `Não foi possível iniciar o ${ad}. Nada foi enviado.`,
  gelen: (ad) => `Conversa movida do ${ad}`,
  araclar: (ad) => `${ad} · ferramentas`,
  eskisiDuruyor: "A conversa anterior continua como estava; esta é a cópia movida.",
};

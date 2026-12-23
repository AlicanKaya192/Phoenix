import type { KayitMetinleri } from "./tr";

export const ptBR: KayitMetinleri = {
  soru: "Salvar esta conversa no seu vault?",
  aciklama:
    "Se sim, uma nota é criada no vault e escrita conforme a conversa avança. A conversa fica à esquerda de qualquer forma.",
  kapali: (klasor: string) =>
    `Se sim, o vault é ativado e a conversa é escrita em uma nota lá: ${klasor}. A conversa fica à esquerda de qualquer forma.`,
  evet: "Sim, salvar",
  hayir: "Não, não salvar",
  once: "Escolha antes de a mensagem ser enviada.",
  isaret: "no vault",
  isaretAciklama: "Abrir a nota desta conversa no vault",
  ayar: "Salvar conversas no vault",
  ayarAciklama:
    "O Phoenix pode perguntar a cada nova conversa ou seguir a resposta que você der aqui. As conversas ficam à esquerda de qualquer forma.",
  sor: "Perguntar",
  hep: "Sempre salvar",
  hic: "Nunca salvar",
  klasor: "Conversas",
  sen: "Você",
  dosyalar: "Arquivos alterados",
};

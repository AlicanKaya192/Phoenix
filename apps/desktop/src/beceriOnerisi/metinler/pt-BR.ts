import type { OneriMetinleri } from "./tr";

export const ptBR: OneriMetinleri = {
  baslik: (ad) => `Sugestão de habilidade: ${ad}`,
  ne: "O agente tirou um método do trabalho concluído. Se você não adicionar, nada é salvo.",
  incele: "Revisar",
  kapat: "Fechar o texto",
  yokSay: "Ignorar",
  ekle: "Adicionar ao Phoenix",
  eklendi: "adicionada",
  yokSayildi: "ignorada",
  eklenemedi: "A habilidade não foi adicionada",
  grup: "Sugestões de habilidades",
  ayar: "Permitir que agentes sugiram habilidades",
  ayarAciklama:
    "Quando Claude, Codex ou Gemini encontra no trabalho concluído um método que será útil de novo, mostra um cartão na conversa. Nada é salvo até você adicionar. Vale para conversas iniciadas a partir de agora.",
};

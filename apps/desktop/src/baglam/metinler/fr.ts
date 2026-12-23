import type { BaglamMetinleri } from "./tr";

export const fr: BaglamMetinleri = {
  baslik: "Contexte",
  kullanilmis: (n: number) => `${n} % utilisés`,
  olculmedi: "Le contexte n’a pas encore été mesuré.",
  yeniSohbet: "Dès que le chat commence, vous voyez ici à quel point son contexte est rempli.",
  dokumYok: (ajan: string) => `${ajan} ne dit pas ce qui remplit son contexte.`,
  esige: (n: string) => `Encore ${n} jetons avant la compression automatique`,
  esik: "Compresser automatiquement à",
  esikOtomatik: "Automatique",
  esikAciklama:
    "Une valeur plus basse consomme moins de votre limite ; l’agent résume plus tôt les anciens messages. Vaut pour tous les chats.",
  sikistir: "Compresser le chat",
  sikistirilamadi: "Impossible de compresser le chat ; il continue comme avant.",
  sikistirildi: "Contexte compressé",
  sonradan: "chargé au besoin",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "Prompt système",
    system_tools: "Outils système",
    mcp_tools: "Outils MCP",
    mcp_instructions: "Instructions des serveurs MCP",
    custom_agents: "Agents personnalisés",
    memory_files: "Fichiers de mémoire",
    skills: "Skills",
    messages: "Messages",
    autocompact_buffer: "Réservé à la compression",
    free_space: "Espace libre",
  },
};

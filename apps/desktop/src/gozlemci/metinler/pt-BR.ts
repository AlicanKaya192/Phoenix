import type { GozlemciMetinleri } from "./tr";

export const ptBR: GozlemciMetinleri = {
  baslik: "Agente observador",
  ayar: "Fazer um segundo modelo observar as chamadas de ferramentas",
  aciklama: "Ele escreve um aviso no chat quando algo parece suspeito.",
  modelYok: "Escolha um modelo primeiro.",
  model: "Modelo",
  modelAciklama:
    "Com um modelo local, nada sai deste computador. Codex e Gemini não podem ser escolhidos porque não dá para consultá-los sem ferramentas.",
  yerelYok: "Um modelo local ativado nas configurações também aparece aqui.",
  claude: "Claude Haiku",
  not: "Ele só avisa: não permite nada e não interrompe comandos. O modelo recebe as últimas mensagens e as chamadas de ferramentas; segredos são ocultados e as saídas das ferramentas não são enviadas.",
  sinir: "O Claude é consultado no máximo 200 vezes por dia.",
  politika: "A política desativa o observador.",
  degismedi: "O observador não foi alterado",
  okunamadi: "Não foi possível ler o observador",
  sorun: {
    no_model: "Escolha um modelo primeiro.",
    model_not_allowed: "Este modelo não está ativado ou o provedor não é permitido.",
    locked_by_policy: "O arquivo de política deste computador não permite isso.",
  },
  uyari: {
    baslik: "Ativar o observador com o Claude?",
    ne: "Enquanto os agentes trabalham, o Claude Haiku olha o que eles fazem e avisa você.",
    risk: "As chamadas de ferramentas e as últimas mensagens são enviadas a um modelo separado. Isso inclui os chats com Codex e Gemini; o uso é descontado da sua conta do Claude.",
    koruma: "Proteção",
    korumalar: [
      "O texto passa primeiro pela busca de segredos.",
      "As saídas das ferramentas não são enviadas; textos longos nas chamadas são cortados.",
      "O observador não pode permitir nem interromper nada.",
    ],
    vazgec: "Cancelar",
    ac: "Ativar mesmo assim",
    kapat: "Fechar",
  },
  kart: "Aviso do observador",
  kartNotu: (model) => `${model} · apenas um aviso, o trabalho não foi interrompido`,
  bakamadi: {
    no_answer:
      "O observador não conseguiu olhar este trabalho: o modelo não deu uma resposta legível.",
    day_limit:
      "O observador não conseguiu olhar este trabalho: as 200 consultas de hoje ao Claude acabaram.",
    model_gone:
      "O observador não conseguiu olhar este trabalho: o modelo local escolhido não está mais ativado.",
  },
};

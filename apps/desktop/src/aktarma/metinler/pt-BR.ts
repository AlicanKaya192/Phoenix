import type { AktarmaMetinleri } from "./tr";

export const ptBR: AktarmaMetinleri = {
  baslik: "Trazer conversas de outros aplicativos",
  nereden: "De onde",
  dosyadan: "ChatGPT e claude.ai",
  ara: "Buscar por título ou projeto",
  sohbet: (n) => (n === 1 ? "1 conversa" : `${n} conversas`),
  mesaj: (n) => (n === 1 ? "1 mensagem" : `${n} mensagens`),
  adsiz: "Conversa sem título",
  projesiz: "Sem projeto",
  projeninHepsi: (ad) => `${ad}: todas as conversas`,
  hepsi: "Todas",
  burada: "No Phoenix",
  okunuyor: "Lendo as conversas…",
  yok: (ad) => `Não há conversas do ${ad} para trazer neste computador.`,
  dosyaAnlat:
    "Essas conversas ficam na sua conta, não no seu computador. Exporte os seus dados (ChatGPT: Configurações, Controles de dados; claude.ai: Configurações, Privacidade). Descompacte o arquivo ZIP que chega por e-mail e escolha a pasta.",
  klasorSec: "Escolher a pasta",
  baskaKlasor: "Escolher outra pasta",
  dosyaSorunu: {
    no_chats:
      "Nenhuma conversa foi encontrada nesta pasta. Ela deve ter um arquivo conversations.json.",
    too_large: "Este arquivo é grande demais para ser lido.",
    unreadable: "Não foi possível ler a pasta.",
  },
  nasilSurer: {
    claude:
      "A conversa é copiada e a original fica onde está. Quando você escreve, o Claude continua de onde parou.",
    codex:
      "A conversa é copiada e a original fica onde está. Quando você escreve, o Codex continua de onde parou.",
    gemini:
      "A conversa é copiada e a original fica onde está. Quando você escreve, o Gemini recebe o texto da conversa e continua dali.",
    dosya:
      "As conversas do ChatGPT continuam com o Codex e as do claude.ai com o Claude. Quando você escreve, o agente recebe o texto da conversa.",
  },
  secili: (n) => (n === 1 ? "1 selecionada" : `${n} selecionadas`),
  vazgec: "Cancelar",
  aktar: "Trazer",
  aktariliyor: "Trazendo…",
  eksik: (n) =>
    n === 1
      ? "1 conversa não pôde ser lida; as outras estão aqui."
      : `${n} conversas não puderam ser lidas; as outras estão aqui.`,
  olmadi: "Não funcionou. Tente de novo.",
  aktarildi: (ad) => `Esta conversa veio do ${ad}`,
  asliDuruyor: "A original continua lá, sem mudanças.",
  kapat: "Fechar",
};

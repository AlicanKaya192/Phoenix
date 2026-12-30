import type { HakkindaMetinleri } from "./tr";

export const ptBR: HakkindaMetinleri = {
  ne: "Roda o Claude, o Codex e o Gemini em uma só janela, com a sua própria conta.",
  kopyala: "Copiar dados da versão",
  kopyalandi: "Copiado",
  kopyalanamadi: "Não foi possível copiar",
  giden: "O que vai para a internet",
  gidenler: {
    phoenix: {
      ad: "O próprio Phoenix",
      aciklama:
        "Não envia dados de uso nem relatórios de falhas. Não existe um servidor do Phoenix que colete seus dados.",
    },
    surum: {
      ad: "Verificação de atualizações",
      aciklama:
        "Pergunta ao github.com se há uma versão nova e não envia nada sobre você. Pode ser desligada nesta página.",
    },
    ajan: {
      ad: "O que você escreve a um agente",
      aciklama:
        "Sua mensagem, os arquivos anexados e o que o agente lê vão para o serviço do agente escolhido: Anthropic no Claude, OpenAI no Codex, Google no Gemini. Com um modelo neste computador, nada disso sai dele.",
    },
    ses: {
      ad: "Sua voz",
      aciklama:
        "Vira texto neste computador e nenhuma gravação é guardada. O texto segue como uma mensagem que você digitou para o agente.",
    },
    hava: {
      ad: "Tempo",
      aciklama:
        "Quando você pergunta em voz alta, o nome e a posição da cidade e o dia vão para open-meteo.com.",
    },
    model: {
      ad: "Modelos de voz",
      aciklama: "Vêm de huggingface.co quando você os baixa. Depois disso funcionam sem internet.",
    },
    beceri: {
      ad: "Busca de habilidades",
      aciklama: "Se você busca habilidades no GitHub, as palavras digitadas vão para github.com.",
    },
    telegram: {
      ad: "Telegram",
      aciklama: "Se você conectar, a conversa com o seu bot passa pelo Telegram. Vem desativado.",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "Se você ativar, seu perfil mostra que você usa o Phoenix e quantos agentes estão trabalhando. Nomes de projetos e mensagens não são enviados.",
    },
    telefon: {
      ad: "Seu celular",
      aciklama: "Conecta-se direto a este computador na mesma rede, sem servidor no meio.",
    },
  },
  parcalar: "Voz e tempo",
  parcalarNot:
    "Os modelos de voz vêm no instalador maior; no menor, são baixados quando você pede.",
  whisper: "Transforma a sua fala em texto.",
  supertonic:
    "A voz do Phoenix. É gerada por IA e não pode ser apresentada como a de uma pessoa real.",
  ema: "A voz feminina em turco. Foi criada por IA e não é de nenhuma pessoa real.",
  hava_verisi: "Dados do tempo.",
  sayfasi: (ad) => `Abrir a página de ${ad}`,
  lisanslar: "Licenças",
  kaynakAciklama: "Abre a página do Phoenix no GitHub.",
  paketAciklama: (sayi) => `Os ${sayi} pacotes incluídos e o código vindo de outros projetos.`,
  paketler: (sayi) => `Pacotes (${sayi})`,
  alinan: "Código de outros",
  ara: "Buscar pacotes ou licenças",
  paketYok: "Nenhum pacote com esse nome.",
  kapat: "Fechar",
};

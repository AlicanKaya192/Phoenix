import type { SesliMetinleri } from "./tr";

export const ptBR: SesliMetinleri = {
  dinliyor: "Ouvindo",
  duydu: "Ouvi",
  gitmedi: "Não consegui perguntar",
  konusuyor: "Dizendo a resposta",
  sustur: "Silenciar",
  kapat: "Fechar",
  tasi: "Arraste para mover",
  yaziyor: "Escrevendo",
  secenekler: "As opções:",
  sormaz: {
    baslik: "Trabalha sem perguntar nesta conversa",
    alt: "Você disse “permitir tudo” em voz alta. O que não pode ser desfeito ainda é perguntado.",
    geri: "Voltar a perguntar",
  },
  mikrofon: {
    kapat: "Desligar o microfone",
    ac: "Ligar o microfone",
    kapandi: "Microfone desligado",
    acildi: "Microfone ligado",
  },
  anlik: {
    ses: (yuzde) => `Volume em ${yuzde}%`,
    sessiz: "Sem som",
    play: "Música tocando",
    pause: "Música pausada",
    next: "Próxima faixa",
    previous: "Faixa anterior",
    calanYok: "Nada está tocando",
    parlaklik: (yuzde) => `Brilho em ${yuzde}%`,
    pil: (yuzde, sarjda) => `Bateria em ${yuzde}%${sarjda ? ", na tomada" : ""}`,
    goruntu: "A captura de tela está em Imagens",
    tamam: "Pronto",
    aciliyor: (ad) => `Abrindo ${ad}`,
  },
  ayar: {
    grup: "Conversar por voz",
    dinle: "Ouvir quando disser “Phoenix”",
    dinleAciklama:
      "O microfone fica ligado e espera apenas a palavra “Phoenix”. O que você diz vira texto neste computador e não é guardado. Você também pode dar uma permissão por voz; o que apaga dados você confirma só com a mão. Quando você pergunta sobre o tempo, só a cidade e o dia vão para open-meteo.com.",
    adaKapali: "Não funciona com a ilha desligada.",
    dinliyor: "Ouvindo. Diga algo como “Phoenix, what time is it?”",
    hazirlaniyor: "Preparando…",
    dinlemeDosyasi: (boyut: string) =>
      `Primeiro é preciso baixar o modelo de escuta: ${boyut}, uma única vez, de huggingface.co.`,
    kart: "Ouvir com a placa de vídeo",
    kartDosyasi: (boyut: string) =>
      `Sua placa de vídeo pode ouvir você mais rápido e com menos erros. O modelo tem ${boyut} e é baixado uma única vez de huggingface.co.`,
    sesDosyasi: (boyut: string) =>
      `Primeiro é preciso baixar o modelo de voz: ${boyut}, uma única vez, de huggingface.co. Até lá, as respostas aparecem na tela.`,
    indir: "Baixar",
    durdur: "Parar",
    iniyor: (yuzde: number) => `Baixando: ${yuzde}%`,
    indirilemedi: {
      unreachable: "Não foi possível baixar. Verifique a internet; continua de onde parou.",
      wrong: "O arquivo recebido não era o esperado e foi apagado. Tente de novo.",
      not_kept: "Não foi possível salvar o arquivo. Verifique se há espaço no disco.",
    },
    sagir: {
      no_microphone: "Nenhum microfone encontrado. Ao conectar um, começa a ouvir sozinho.",
      not_allowed:
        "O Windows não permite o microfone: ative em Configurações, Privacidade e segurança, Microfone.",
      no_model: "Não foi possível ler o modelo de escuta.",
      unsupported: "Ainda não funciona neste computador.",
      gone: "A escuta parou. Desligue e ligue de novo.",
    },
    dil: "O idioma que você fala",
    dilAciklama:
      "Os arquivos de idioma são comuns, não há mais nada para baixar. Fora do turco e do inglês, coisas como lembretes e o clima ficam com o agente, e não com o Phoenix; demora um pouco mais.",
    cinceSes: "Voz em chinês",
    cinceDosyasi: (boyut: string) =>
      `Para ouvir as respostas em chinês, é preciso baixar um arquivo de voz à parte: ${boyut}, uma única vez, de huggingface.co. Até lá, as respostas aparecem na tela. Este idioma só tem voz de mulher.`,
    cevap: "Respostas",
    cevapAciklama:
      "Como a resposta chega quando você fala. Uma conversa iniciada assim é salva no vault sem perguntar, a não ser que “Nunca salvar” esteja escolhido.",
    sormadan: "Fazer o que eu falar sem perguntar",
    sormadanAciklama:
      "Abrir programas, desenhar, gravar arquivos ou pesquisar na web não espera permissão. Apagar, enviar, baixar e instalar continua sendo perguntado.",
    mikrofon: "Microfone",
    mikrofonAciklama:
      "Desligado, o Phoenix não ouve você; o resto continua funcionando. O botão de microfone na ilha faz o mesmo.",
    mikrofonSimdiKapali: "O microfone está desligado. O Phoenix não ouve você.",
    mikrofonTusu: "Atalho do microfone",
    mikrofonTusuAciklama: "Desliga e liga o microfone em qualquer programa.",
    mikrofonTuslari: {
      ctrl_shift: "Ctrl + Shift + F9",
      alt: "Alt + F9",
      ctrl_alt: "Ctrl + Alt + F9",
    },
    yollar: { sesli: "Por voz", yazi: "Texto na tela" },
    ses: "A voz do Phoenix",
    sesAciklama: "A voz é criada por IA neste computador.",
    sesler: { F1: "Mulher", M4: "Homem" },
    dene: "Ouvir",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "Lugar do texto",
    yerAciklama: "Começa no meio da tela. Arraste para onde quiser e ele fica lá.",
    ortala: "Mover para o meio",
  },
};

import type { BilgisayarMetinleri } from "./tr";

export const ptBR: BilgisayarMetinleri = {
  baslik: "Usar o computador",
  ayar: "Permitir que agentes trabalhem em outros programas",
  aciklama:
    "Claude, Codex e Gemini veem a janela de um programa que você permite, clicam e digitam nela. Nas conversas abertas vale a partir da sua próxima mensagem; no Codex, só em conversas novas.",
  kipler: {
    off: "Desligado",
    ask_every_action: "Perguntar a cada ação",
    ask_risky_only: "Perguntar só quando houver risco",
  },
  sinirlar: [
    "O programa é perguntado em cada conversa.",
    "Phoenix, terminais, configurações do sistema e gerenciadores de senhas ficam fechados até você liberá-los abaixo.",
    "Um agente não pode digitar em um campo de senha até você permitir isso abaixo. Também não vê o que há nele: ele fica coberto na imagem. O Phoenix reconhece o campo pelo que o programa informa.",
    "Botões que parecem enviar, excluir ou comprar são perguntados antes. O Phoenix reconhece um botão pelo nome dado pelo programa; um nome enganoso passa despercebido.",
    "A imagem da janela vai para o modelo do agente; o programa dele pode guardá-la no próprio registro.",
    "Ctrl+Alt+Esc fecha todos na hora, em qualquer programa em que você esteja.",
  ],
  acik: (ajan) => `${ajan} pode trabalhar em outros programas`,
  gosterir: (ajan) => `${ajan} pode mostrar na tela, mas não agir`,
  kapat: "Parar",
  kart: {
    guide: (ajan, uygulama) => `${ajan} quer guiar você em ${uygulama}`,
    open: (ajan, uygulama) => `${ajan} quer usar ${uygulama}`,
    click: (ajan, uygulama) => `${ajan} quer clicar em ${uygulama}`,
    drag: (ajan, uygulama) => `${ajan} quer arrastar ou desenhar em ${uygulama}`,
    type: (ajan, uygulama) => `${ajan} quer digitar em ${uygulama}`,
    press: (ajan, uygulama) => `${ajan} quer pressionar teclas em ${uygulama}`,
  },
  riskli: "Pode ser arriscado",
  rehberNotu:
    "Se você aceitar, esta conversa verá a janela e colocará marcas na sua tela. Não poderá clicar nem digitar.",
  acmaNotu:
    "Se você aceitar, esta conversa verá a janela desse programa com tudo o que aparece nela. Você pode parar a qualquer momento.",
  yazilacak: "O que será digitado",
  programinAdi: "Nome dado pelo programa:",
  adYok: "O programa não dá nome a este lugar.",
  adimlar: {
    guide: "pediu para guiar",
    point: "mostrou",
    apps: "viu os programas",
    open: "pediu um programa",
    look: "olhou a janela",
    click: "clicou",
    drag: "arrastou",
    type: "digitou",
    press: "pressionou teclas",
    scroll: "rolou",
  },
};

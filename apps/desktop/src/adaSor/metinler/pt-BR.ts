import type { AdaSorMetinleri } from "./tr";

export const ptBR: AdaSorMetinleri = {
  yerTutucu: "Pergunte ao Phoenix",
  devam: "Continuar",
  gonder: "Perguntar",
  kapat: "Fechar (Esc)",
  yeni: "Nova pergunta",
  secim: (secili) => `IA e modelo: ${secili}`,
  yer: (secili) => `Onde trabalha: ${secili}`,
  yerler: "Onde trabalha",
  projesiz: "Sem projeto",
  projeGerek: (ajan) =>
    `${ajan} não consegue trabalhar sem projeto: não há como mantê-lo em uma pasta. Abra um projeto no Phoenix ou escolha outra IA.`,
  kaydedilir: "Registrada no vault",
  kaydedilmez: "Não registrada no vault",
  baslamadi: "A conversa não pôde começar. Veja no Phoenix se a IA está pronta.",
  gitmedi: "A mensagem não foi enviada. Tente de novo ou abra na conversa.",
  bilgisayarAcik: "Pode usar o computador",
  bilgisayarKapali: "Não pode usar o computador",
  bilgisayarOlmadi:
    "Não foi possível alterar. O Phoenix mostra o motivo em Configurações, Segurança.",
  ayar: {
    ad: "Perguntar na ilha",
    aciklama:
      "Em qualquer programa, pressione rápido estas teclas para escrever ou segure-as para falar; ao soltar, a pergunta é enviada e a resposta aparece na ilha. O microfone só fica ligado enquanto você segura. A conversa fica no Phoenix e sua tela não é enviada.",
    baskasinda: "Outro programa usa estas teclas. Escolha outras.",
    yok: "Ainda não funciona neste sistema.",
    adaKapali: "Não funciona com a ilha desligada.",
    tuslar: {
      kapali: "Desligado",
      ctrl_shift: "Ctrl + Shift + Espaço",
      alt: "Alt + Espaço",
      ctrl_alt: "Ctrl + Alt + Espaço",
    },
  },
};

import type { KurulumMetinleri } from "./tr";

export const ptBR: KurulumMetinleri = {
  ekleme: "Não adicionar",
  eklendi: "adicionado",
  eklenmedi: "não adicionado",
  ajan: {
    baslik: (ad) => `Sugestão de agente: ${ad}`,
    model: "Modelo",
    yetkiler: "Permissões",
    sec: "Escolha aqui o modelo e as permissões; depois você também os muda em Configurações › Agentes.",
    nerede: "Ele está em Configurações › Agentes, onde você pode alterá-lo ou excluí-lo.",
    roluAc: "Ver a apresentação inteira",
    roluKapat: "Fechar a apresentação",
    ekle: "Adicionar",
    eklenemedi: "O agente não foi adicionado",
    adAlinmis: "Você já tem um agente com este nome.",
  },
  kaynak: {
    baslik: "Habilidades no GitHub",
    sor: "O agente quer ver as habilidades neste endereço. O Phoenix só se conecta a ele depois que você clicar em Ver.",
    bak: "Ver",
    bakma: "Não ver",
    yenidenBak: "Ver de novo",
    bakiliyor: "O Phoenix está vendo as habilidades neste endereço…",
    uyari:
      "Outras pessoas escreveram isto e ninguém verificou. Os agentes seguem o texto da habilidade que você adiciona; leia antes.",
    yok: "Não há habilidades neste endereço.",
    ulasilamadi:
      "Não foi possível acessar o endereço. O repositório precisa ser público; verifique também sua conexão.",
    zatenVar: "já existe",
    gosterilemiyor:
      "Parte do texto não aparece aqui como é: pode ser uma senha de exemplo ocultada ou caracteres invisíveis. Você ainda pode adicioná-la.",
    disarida: (n) =>
      n === 1
        ? "Há mais 1 habilidade que não aparece aqui. Peça a pasta dela ao agente."
        : `Há mais ${n.toLocaleString("pt-BR")} habilidades que não aparecem aqui. Peça a pasta delas ao agente.`,
    secilenleriEkle: "Adicionar selecionadas",
    eklenenler: (adlar) => `Adicionado: ${adlar}. Vale para conversas iniciadas a partir de agora.`,
    eklenemedi: "Algumas não foram adicionadas",
    yapilamadi: "Não funcionou",
  },
};

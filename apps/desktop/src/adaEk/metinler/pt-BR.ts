import type { EkMetinleri } from "./tr";

export const ptBR: EkMetinleri = {
  hazir: "Comandos prontos",
  komutlar: {
    goruntu: "Tirar uma captura de tela",
    masaustu: "Mostrar a área de trabalho",
    indirilenler: "Abrir Downloads",
    belgeler: "Abrir Documentos",
    sessiz: "Desligar o som",
    duraklat: "Pausar a música",
    kilitle: "Bloquear o computador",
  },
  ipucu: "Também dá para escrever ou falar em inglês: “volume to 30”, “open Paint”.",
  olmadi: "Não foi possível fazer isso.",
  pano: "Histórico da área de transferência",
  panoBos: "Você ainda não copiou nada.",
  maskeli: "•••• oculto",
  kopyala: "Copiar de novo",
  unut: "Tirar da lista",
  hepsiniUnut: "Limpar o histórico",
  yapilacaklar: "Lista de tarefas",
  listeBos: "Sua lista está vazia.",
  yeniSatir: "Nova tarefa",
  ekle: "Adicionar",
  sil: "Excluir",
  listeDolu: "A lista comporta no máximo 50 itens. Exclua um primeiro.",
  gizli: "texto oculto",
  ayar: {
    grup: "Mais na ilha",
    bildirimler: "Notificações de outros apps",
    bildirimlerAciklama: "Quando um app escolhido tem uma notificação, ela aparece na ilha.",
    programYok: "Nenhum app tem notificação agora. Quando houver uma, ela aparece aqui.",
    izinYok:
      "O Windows não permite ler as notificações. Você pode permitir em Configurações do Windows, Privacidade, Notificações.",
    yenile: "Atualizar",
    metniGizle: "Ocultar o texto da notificação",
    metniGizleAciklama:
      "A ilha mostra só o nome do app e a quantidade. Códigos de acesso continuam ocultos mesmo com isto desligado.",
    pano: "Histórico da área de transferência",
    panoAciklama: "Copie de novo, pela ilha, o que copiou por último.",
    yapilacaklar: "Lista de tarefas",
    yapilacaklarAciklama: "Sua lista curta fica na ilha e nunca sai deste computador.",
    uyari: {
      panoBaslik: "Ativar o histórico da área de transferência?",
      panoNe:
        "O que você copia, inclusive senhas, pode ficar no histórico enquanto o Phoenix estiver aberto.",
      bildirimBaslik: "Mostrar notificações na ilha?",
      bildirimNe: "O Phoenix lê as notificações do Windows dos apps que você escolher.",
      ac: "Ativar",
      panoKoruma: [
        "Cópias marcadas como privadas ficam de fora",
        "Texto com cara de chave não é guardado e aparece oculto",
        "O histórico nunca vai para um arquivo e some quando o Phoenix fecha",
      ],
      bildirimKoruma: [
        "Só os apps que você escolher",
        "As notificações não são guardadas nem entregues aos agentes",
        "O texto vem oculto",
      ],
    },
  },
  sonKopya: (sayi) => (sayi === 1 ? "última cópia" : `últimas ${sayi} cópias`),
  bittiSayisi: (biten, hepsi) => `${biten} de ${hepsi} concluídas`,
  eklendi: (metin) => `Adicionado à lista: ${metin}`,
  yeniBildirim: (program, sayi) =>
    `${program} · ${sayi} ${sayi === 1 ? "nova notificação" : "novas notificações"}`,
};

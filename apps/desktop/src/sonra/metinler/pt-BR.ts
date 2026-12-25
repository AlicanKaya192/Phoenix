import type { SonraMetinleri } from "./tr";

export const ptBR: SonraMetinleri = {
  zamanla: "Agendar a mensagem",
  zamaniDegistir: "Mudar o horário",
  zamaniKaldir: "Remover o horário",
  gonderilecek: (an) => `${an} · será enviada`,
  ipucu: (proje) => `${proje} · mensagem agendada · Ctrl Enter agenda`,
  hazir: {
    saat: "Daqui a uma hora",
    aksam: "À noite",
    sabah: "De manhã",
    kota: "Quando a cota renovar",
  },
  baskaZaman: "Outro horário",
  gun: "Dia",
  saat: "Hora",
  sec: "Escolher",
  baslik: (sayi) => (sayi === 1 ? "1 mensagem agendada" : `${sayi} mensagens agendadas`),
  burada: "fica aqui até ser enviada",
  duzenle: "Editar",
  iptal: "Cancelar",
  simdiGonder: "Enviar agora",
  duzenleBaslik: "Editar a mensagem agendada",
  mesaj: "Mensagem",
  zaman: "Quando",
  kaydet: "Salvar",
  tutulan: {
    missed: "O Phoenix não estava aberto na hora marcada. Não foi enviada.",
    not_taken: "Não foi possível entregá-la ao agente. Não foi enviada.",
    locked_by_policy: "O arquivo de política deste computador não permite. Não foi enviada.",
  },
  kotaBekler: (an) =>
    an === null
      ? "A cota acabou e não se sabe quando renova. A mensagem será enviada depois disso."
      : `A cota acabou e renova ${an}. A mensagem será enviada depois disso.`,
  eksiz: "Uma mensagem com arquivos ou imagens não pode ser agendada.",
  politika: "O arquivo de política deste computador não permite mensagens agendadas.",
  olmadi: "O Phoenix não conseguiu fazer isso. Tente de novo.",
  redler: {
    no_such_message: "Esta mensagem não está mais na lista; foi enviada ou cancelada.",
    no_such_chat: "Esta conversa não existe mais.",
    no_text: "A mensagem não pode ficar vazia.",
    too_long: "A mensagem é longa demais.",
    too_many: "Não dá para agendar mais mensagens. Cancele uma antes.",
    holds_secret: "Algo no texto parece uma senha ou chave. Retire isso.",
    bad_time:
      "Escolha um horário dentro de um ano que ainda não passou. Escreva a hora como 09:00.",
    locked_by_policy: "O arquivo de política deste computador não permite isso.",
  },
  gorev: {
    baslatti: (ad) => ["Iniciada pela tarefa ", ad],
    kosullar: "sem supervisão · modo estrito",
    bekliyor: "A tarefa está esperando",
    beri: (an) => `início da espera: ${an}`,
    kota: "Cota",
    doldu: (an) => (an === null ? "esgotada, renovação desconhecida" : `esgotada, renova ${an}`),
    bilinmiyor: "desconhecida",
    yuzde: (yuzde) => `${yuzde}% usada`,
    kartBaslik: (ajan) => `Cota de uso do ${ajan} esgotada`,
    yenilenme: (an, program) => `renova ${an} · informado por ${program}`,
    yenilenmeBilinmiyor: "renovação desconhecida",
    surer: "A tarefa espera aqui e continua sozinha de onde parou quando a cota renovar.",
    sorulur:
      "A tarefa espera aqui. O Phoenix não adivinha quando a cota renova: pergunta de vez em quando e, então, a tarefa continua de onde parou.",
    durdur: "Parar a tarefa",
    dene: "Tentar agora",
  },
};

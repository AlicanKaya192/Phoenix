import type { EklentiMetinleri } from "./tr";

export const ptBR: EklentiMetinleri = {
  baslik: "Extensões instaladas",
  ozet: (sayi, acik) =>
    `${sayi} ${sayi === 1 ? "extensão" : "extensões"} · ${acik} ${acik === 1 ? "ligada" : "ligadas"}`,
  denetim: (sayi) => (sayi === 0 ? "Nenhum plugin ativado" : `Plugins ativados: ${sayi}`),
  okunuyor: "Lendo as extensões…",
  okunamadi: "Não foi possível ler as extensões.",
  yenidenDene: "Tentar de novo",
  olmadi: "O Phoenix não conseguiu fazer isso. Tente de novo.",
  mcpyeGit: "Servidores MCP e contas",
  klasordenKur: "Instalar de uma pasta",
  bos: "Nenhuma extensão instalada",
  bosAciklama:
    "Uma extensão é um pequeno programa que você instala de uma pasta do seu computador: ela faz algo quando um trabalho termina ou dá ferramentas aos agentes.",
  not: "Uma extensão é um programa separado; o código dela não roda dentro do Phoenix. Quando um agente chama uma ferramenta dela, você é consultado como sempre.",
  kaynak:
    "Uma extensão só é instalada de uma pasta deste computador; o Phoenix não baixa nenhuma. Ela chega desligada.",
  dosya: "Arquivo de descrição",
  ad: "Nome",
  surum: "Versão",
  yayimci: "Autor",
  dosyaSayisi: "Arquivos",
  dinler: "Ouvinte",
  arac: "Ferramentas",
  yazan: (kim) => `Por ${kim}`,
  secenekler: (ad) => `${ad}: opções`,
  izinleriDegistir: "Mudar permissões",
  degerleriGir: "Informar valores",
  kaldir: "Remover",
  ajan: {
    ad: "Agente de extensão",
    urun: "Agentes das extensões",
    baslik: "Agente",
    sormayabilir: "pode agir sem perguntar",
    aciklama:
      "O agente que ela traz é um programa de outra pessoa: pode alterar arquivos e executar comandos sem perguntar. O Phoenix só pergunta o que ele perguntar e mostra na conversa o que ele faz.",
    kapali:
      "A extensão que traz o agente desta conversa está desligada ou foi removida. Ligue-a e a conversa continua.",
  },
  istekler: "O que ela pede",
  istek: {
    olay: (olaylar) => `É avisada: ${olaylar}`,
    okur: "Ler o que é escrito nas conversas",
    yazar: "Escrever mensagens nas conversas",
    arac: "Dar ferramentas aos agentes",
    ajan: "Trazer um agente próprio",
    site: (site) => `Internet: ${site}`,
    deger: (ad) => `Valor: ${ad}`,
  },
  olaylar: {
    session_started: "conversa começou",
    turn_started: "agente começou a trabalhar",
    waiting_for_you: "espera sua resposta",
    turn_finished: "trabalho terminou",
    turn_failed: "trabalho foi interrompido",
    session_ended: "conversa fechada",
  },
  izinYok: "não permitido",
  zorlanamaz: "sem garantia",
  zorlanamazAciklama:
    "Uma linha marcada como “sem garantia” é só a palavra da extensão; o Phoenix não controla aonde o programa vai na internet.",
  durum: {
    off: "desligada",
    ready: "ligada",
    running: "funcionando",
    ended: "encerrada",
    not_started: "não iniciada",
    wrote_too_often: "parada",
    changed: "arquivo mudou",
  },
  durumAciklama: {
    ended: (kod) =>
      kod === null ? "O programa fechou sozinho." : `O programa fechou sozinho (código ${kod}).`,
    not_started:
      "Não foi possível iniciar o programa. Talvez falte neste computador um programa de que ele precisa.",
    wrote_too_often: "Foi parada porque escreveu mais de 60 mensagens em uma hora.",
    changed: (dosya) =>
      `O arquivo “${dosya}” mudou desde a instalação. Se você confia nela, instale de novo a partir da pasta.`,
  },
  yenidenBaslat: "Iniciar de novo",
  kur: {
    baslik: "Instalar extensão de uma pasta",
    klasor: "Pasta",
    sec: "Escolher pasta",
    baska: "Outra pasta",
    okunuyor: "Lendo a pasta…",
    yerine: (eski) => `Ela substitui a versão ${eski}; as permissões dela serão pedidas de novo.`,
    kapaliGelir: "Ela chega desligada; ao ligar, você escolhe o que ela pode fazer.",
    kur: "Instalar",
  },
  ac: {
    baslik: (ad) => `Ligar ${ad}`,
    risk: "Este programa roda no seu computador com as suas permissões: pode ler seus arquivos e acessar a internet. Não ligue se você não confia no autor.",
    izinler: "O que ela pode fazer",
    okur: "Ler o que é escrito nas conversas",
    okurAciklama: "Ela vê suas mensagens e as respostas dos agentes em todas as conversas.",
    yazar: "Escrever mensagens nas conversas",
    yazarAciklama:
      "Uma mensagem dela põe o agente para trabalhar e começa com o nome da extensão. O agente segue as suas configurações de permissão.",
    ac: "Ligar",
    kaydet: "Salvar",
  },
  deger: {
    baslik: (ad) => `${ad}: valores`,
    aciklama: "Ficam nas chaves do sistema e são dados só a esta extensão.",
    kayitli: "salvo",
    yok: "não informado",
    kaydet: "Salvar",
  },
  kaldirma: {
    baslik: (ad) => `Remover ${ad}?`,
    ne: "A cópia dela no Phoenix, as permissões e os valores salvos são apagados. A pasta de onde você a instalou não é tocada.",
    kaldir: "Remover",
  },
  ret: {
    unknown: "Esta extensão não está mais na lista.",
    folder_unreadable: "Não foi possível ler a pasta.",
    no_plugin_file:
      "Esta pasta não tem o arquivo phoenix-eklenti.json; não é uma extensão do Phoenix.",
    made_for_newer: "Esta extensão foi escrita para um Phoenix mais novo.",
    id_invalid:
      "O identificador da extensão não serve: pode ter letras, números, - e _, e não pode começar com “phoenix”.",
    name_taken: "Você tem um servidor MCP com o mesmo nome. Mude o nome dele primeiro.",
    asks_nothing: "Esta extensão não faz nada: não tem ouvinte, ferramentas nem agente.",
    too_large: "A pasta é grande demais: no máximo 500 MB e 20.000 arquivos podem ser instalados.",
    secret_in_text:
      "Há uma senha ou chave à vista no arquivo de descrição. O autor deve colocá-la na lista “secrets”.",
    not_what_was_seen: "A pasta mudou depois que você olhou. Olhe de novo.",
    vault_failed: "As chaves do sistema não aceitaram o valor.",
    copy_failed: "Não foi possível copiar os arquivos. Veja se há espaço no disco.",
  },
  retAyrinti: {
    file_not_understood: (neden) => `O arquivo de descrição não foi entendido: ${neden}`,
    command_invalid: (komut) => `O programa que ela executa não foi encontrado: ${komut}`,
    value_name_invalid: (ad) => `O valor não serve: ${ad}`,
    link_inside: (dosya) =>
      `A pasta tem um atalho que leva a outro lugar: ${dosya}. Uma pasta assim não é instalada.`,
    changed: (dosya) =>
      `O arquivo “${dosya}” mudou desde a instalação. Instale a extensão de novo a partir da pasta.`,
    value_missing: (ad) => `Informe primeiro o valor ${ad}.`,
  },
};

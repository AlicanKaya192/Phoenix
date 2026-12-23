import type { BirlestirmeMetinleri } from "./tr";

const branches = (n: number) => (n === 1 ? "1 branch" : `${n} branches`);

export const ptBR: BirlestirmeMetinleri = {
  bolum: "Parte da aba Arquivos",
  degisiklikler: "Alterações",
  baslik: "Fila de merge",
  alt: "testa as branches juntas",

  hazirDal: (n) => (n === 1 ? "1 branch pronta para merge" : `${n} branches prontas para merge`),
  kuyruktaDal: (n) => `${branches(n)} na fila`,
  kuyrukKapali: "fila desligada",
  test: "teste:",
  bulunanaKadar: (hedef) => `${hedef} não muda até a branch com problema ser encontrada`,
  onayindaDegisir: (hedef) => `${hedef} só muda com a sua aprovação`,
  onayBekliyor: (hedef) => `${hedef} aguarda a sua aprovação`,

  acik: "Ligada",
  kapali: "Desligada",
  politika: "A política desliga a fila de merge.",
  seninKomutun: "o comando que você escreveu",
  enCok: (dakika) => `no máximo ${dakika} min`,
  degistir: "Alterar",
  dene: "Testar",
  durdur: "Parar",
  durduruluyor: "Parando…",

  dal: "Branch",
  ajan: "Agente",
  deneme: "Teste",
  durum: "Estado",
  durumlar: {
    ready: "pronta",
    waiting: "aguardando",
    trying: "em teste",
    passed: "passou",
    culprit: "causa a falha",
    conflicted: "em conflito",
    not_together: "falha em conjunto",
    nothing: "nada de novo",
    missing: "branch não encontrada",
  },
  kuyrugaKoy: "Pôr na fila",
  kuyrugaKoyDal: (dal) => `Pôr na fila: ${dal}`,
  cikar: "Tirar",
  cikarDal: (dal) => `Tirar da fila: ${dal}`,
  hedefleCakisan: (hedef) => `Arquivos em conflito com ${hedef}:`,
  oncekilerleCakisan: "Arquivos em conflito com branches anteriores da fila:",
  ortakGecmisYok: (hedef) =>
    `Esta branch não tem histórico em comum com ${hedef}; não dá para fazer o merge.`,
  cakismaNotu: "Um conflito nunca é resolvido sozinho.",
  dalYok: "Nenhuma outra branch tem commits que faltem na branch principal.",
  dahaVar: (n) => `e mais ${n}`,
  kapaliNotu: "Com a fila desligada, o merge das branches é feito à mão.",
  bosNotu: "A fila está vazia. Ponha nela as branches que você quer testar.",

  agac: (no) => `Teste ${no} · o lote que falha é dividido em dois`,
  dalSayisi: branches,
  tekBasina: (hedef) => `${hedef} sozinha`,
  sonDeneme: "último teste",
  sonuclar: {
    running: "em andamento",
    passed: "passou",
    failed: "falhou",
    timed_out: "tempo esgotado",
    stopped: "parado",
    interrupted: "interrompido",
    not_started: "não pôde rodar",
  },
  bulgular: {
    split: "dividido em dois",
    culprit: "branch com problema",
    not_together: "falha em conjunto",
  },
  sure: (saniye) => `${saniye} s`,

  cikti: (ad) => `Saída do teste · ${ad}`,
  ciktiYok: "O comando não escreveu nada.",
  ciktiKesik: "Só o final da saída é mostrado.",
  bolundu: (ad) => `Ainda não se sabe qual branch causa a falha; ${ad} foi dividido em dois.`,
  suclu: (dal) => `${dal} também falha sozinha; foi tirada da fila.`,
  birlikte:
    "As branches passam uma a uma, mas falham juntas. Nenhuma é culpada sozinha; tire uma da fila e teste de novo.",

  anaDal: "Branch principal",
  degismedi: "sem mudanças",
  araniyor: "sem mudanças · procurando a branch com problema",
  onayBekleniyor: "aguarda aprovação",
  birlesti: "merge feito",
  sonBirlestirme: (an) => `último merge: ${an}`,
  oncekiCommit: (commit) => `O commit anterior: ${commit}`,
  anaDalNotu:
    "Todo merge que grava na branch principal pede a sua aprovação. O comando de teste é você quem dá.",
  incele: "Revisar e fazer o merge",
  bitisler: {
    nothing_left: "Não sobrou nenhuma branch para fazer o merge.",
    target_fails:
      "O comando falha também sem as branches, por isso nenhuma foi culpada. Corrija primeiro o comando ou a branch principal.",
    stopped: "O teste foi parado.",
    interrupted:
      "O teste foi interrompido porque o Phoenix fechou. Ele não continua sozinho; teste de novo.",
    broken: "O teste não pôde ser feito: não deu para iniciar o git ou o comando.",
  },
  eskidi:
    "A branch principal ou uma das branches avançou; este teste não pode mais ser aprovado. Teste de novo.",
  kalanKlasorler:
    "Pastas de teste que não foram removidas. Elas guardam algo que não existe em outro lugar:",

  okunuyor: "Lendo a fila…",
  okunamadi: "Não foi possível ler a fila. O Phoenix tenta de novo em alguns segundos.",
  projeYok: "Escolha primeiro uma pasta de projeto para usar a fila de merge.",
  depoDegil: "Esta pasta não é um repositório git com commit. A fila de merge não funciona aqui.",

  kur: {
    ac: "Ligar a fila de merge",
    ayarla: "Configurar a fila de merge",
    aciklama:
      "A fila junta as branches em espera numa pasta separada do Phoenix e roda ali o comando de teste. Antes de gravar na branch principal, a sua aprovação é pedida de novo.",
    uyari:
      "O comando roda neste computador, com as suas permissões, o código escrito pelos agentes.",
    komut: "Comando de teste",
    komutNotu:
      "Você escreve o comando; a fila não o altera nem o adivinha. Cada teste começa numa pasta limpa: se for preciso instalar algo, inclua no comando.",
    sure: "Duração máxima, em minutos",
    anaDal: "Branch principal",
    bunuKullan: (dal) => `Usar em vez dela: ${dal}`,
    dalsiz: "Nenhuma branch está aberta na pasta do projeto. Abra primeiro a sua branch principal.",
    onay: "Ligar",
    kaydet: "Salvar",
  },
  onay: {
    baslik: "Fazer o merge na branch principal?",
    ozet: (hedef, n) => `${hedef} ← ${branches(n)}`,
    gecti: (komut) => `${komut} passou`,
    simdiki: (hedef, commit) => `${hedef} está agora no commit ${commit}.`,
    cikarildi: (dal) => `${dal} não entra.`,
    onaylamazsan: (hedef) =>
      `Sem a sua aprovação, ${hedef} continua como está. Nenhuma branch é apagada.`,
    birlestir: "Fazer o merge",
    birlestiriliyor: "Fazendo o merge…",
  },
  iptal: "Cancelar",
  kapat: "Fechar",

  redler: {
    locked_by_policy: "O arquivo de política deste computador não permite a fila de merge.",
    not_a_repository: "Esta pasta não é um repositório git.",
    off: "A fila de merge está desligada.",
    invalid_command:
      "O comando precisa ter uma só linha, no máximo 1.000 caracteres, não pode estar vazio nem ter caracteres invisíveis.",
    invalid_limit: "A duração precisa ficar entre 1 e 240 minutos.",
    unknown_branch: "Esta branch não existe mais ou não pode entrar na fila.",
    empty: "A fila está vazia.",
    full: "A fila está cheia; cabem no máximo 20 branches.",
    running: "Isso não pode ser feito durante um teste. Pare-o primeiro.",
    not_what_was_seen: "O que você viu mudou; nada foi feito. Confira de novo.",
    moved:
      "A branch principal ou uma das branches avançou; a aprovação não vale mais. Teste de novo.",
    unfinished:
      "Há um merge ou rebase inacabado na pasta do projeto. Termine-o ou cancele-o primeiro.",
    agent_working:
      "Um agente está trabalhando na pasta do projeto. Tente de novo quando o turno dele acabar.",
  },
  kaydedilmemis: (n) =>
    n === 1
      ? "Merge não feito: a pasta do projeto tem 1 arquivo não salvo. Faça o commit dele ou mova-o primeiro:"
      : `Merge não feito: a pasta do projeto tem ${n} arquivos não salvos. Faça o commit deles ou mova-os primeiro:`,
  baskaYerde: (yol) => `Merge não feito: a branch principal está aberta em outra pasta: ${yol}`,
  yapilamadi: (neden) => `Não foi possível: ${neden}`,

  denetim: (n) =>
    n === 0
      ? "Fila de merge desligada"
      : n === 1
        ? "Fila de merge ligada em 1 projeto"
        : `Fila de merge ligada em ${n} projetos`,
};

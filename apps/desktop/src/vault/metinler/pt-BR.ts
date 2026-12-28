import type { VaultMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("pt-BR");
const adet = (sayi: number, tek: string, cok = `${tek}s`) => `${s(sayi)} ${sayi === 1 ? tek : cok}`;

export const ptBR: VaultMetinleri = {
  vault: "Vault",
  sayi: s,
  gorunumler: "Visão do vault",
  notlar: "Notas",
  harita: "Mapa",
  yeniNot: "Nova nota",
  yeniNotAdi: "Nome da nota",
  yeniNotIpucu: "Use / para uma pasta: decisoes/plano",
  olustur: "Criar",
  vazgec: "Cancelar",
  notlardaAra: "Buscar nas notas",
  kisayolAra: "Ctrl O",
  sonuclar: (sayi) => adet(sayi, "resultado"),
  sonucYok: (aranan) => `“${aranan}” não está em nenhuma nota.`,
  notSayisi: (sayi) => adet(sayi, "nota"),
  disaridaKalan: (sayi) => adet(sayi, "item não mostrado", "itens não mostrados"),
  disaridaKalanNeden:
    "Links, arquivos grandes demais ou que não são texto e nomes que nem todo computador aceita ficam fora da lista.",
  sohbeteDon: "Voltar ao chat",
  agac: "Notas e pastas",

  duzenle: "Editar",
  kaydet: "Salvar",
  copeTasi: "Mover para a lixeira",
  ajanlaDuzenle: "Editar com um agente",
  aktar: "Transferir",
  notMetni: "Texto da nota",
  kaydedilmedi: "Há alterações não salvas.",
  degisiklikleriBirak: "Descartar alterações",
  ajanYazdi: (ajan) => `Escrita por ${ajan}`,
  baglananlar: "Notas que levam a esta",
  baglananYok: "Nenhuma nota leva a esta.",
  boyleNotYok: "Essa nota não existe",
  yapi: "Estrutura",
  yapiyiKimKuruyor: "Quem define a estrutura",
  ben: "Eu",
  ajanlar: "Agentes",
  yapiAciklama:
    "Com “Agentes”, pastas e links são sugeridos para novas notas e aplicados quando você aprova.",

  kapaliBaslik: "O vault está desligado",
  kapaliAciklama:
    "O vault guarda suas notas neste computador como arquivos Markdown simples. Ligue-o nas configurações para usar.",
  ayarlariAc: "Abrir configurações do vault",
  okunamadiBaslik: "Não foi possível ler a pasta do vault",
  okunamadiAciklama:
    "Ela pode ter sido movida ou apagada, ou estar em um disco que não está conectado.",
  yenidenDene: "Tentar de novo",
  bosBaslik: "O vault está vazio",
  bosAciklama:
    "Escreva sua primeira nota ou coloque os arquivos Markdown que você já tem na pasta do vault.",
  bosHarita:
    "A primeira brasa se acende aqui com sua primeira nota. Conforme as notas se ligam, surgem grupos.",
  henuzNotYok: "Nenhuma nota ainda",
  notSec: "Escolha uma nota à esquerda.",
  notKayboldu: "Esta nota não existe mais ou não pode mais ser lida como texto.",

  ikiKopya: (benim, onlarin) =>
    `A nota mudou em outro lugar nesse meio-tempo. Aquela versão ficou como “${onlarin}”; a sua foi salva como “${benim}”.`,
  sirVar: (satir) =>
    `Não foi salva: a linha ${satir} tem um texto com formato de chave ou senha. Remova-o e salve de novo.`,
  sirGizli: (satir) =>
    `A linha ${satir} desta nota tem um texto com formato de chave ou senha. O Phoenix o esconde, e a nota não pode ser editada aqui. Abra o arquivo em outro programa e remova esse texto.`,
  gecersizAd:
    'Este nome não pode ser usado. Evite < > : " \\ | ? *, ponto ou espaço no início e no fim; o Windows reserva nomes como CON e NUL.',
  cokBuyuk: "Não foi salva: a nota tem mais de 1 MB.",
  tasindi: (ad) => `“${ad}” foi para a lixeira.`,
  klasorTasindi: (ad, sayi) =>
    sayi === 0
      ? `A pasta “${ad}” foi removida.`
      : `A pasta “${ad}” e as notas dela (${s(sayi)}) foram para a lixeira.`,
  klasorKaldi: (ad, sayi) =>
    `A pasta “${ad}” continua no lugar porque contém arquivos que não são notas. Notas movidas para a lixeira: ${s(sayi)}.`,
  tasinmadi: "A nota mudou nesse meio-tempo e não foi movida. Veja como ela está e tente de novo.",
  yapilamadi: "Não deu certo",
  kapat: "Fechar",

  copKutusu: "Lixeira",
  copAciklama: "Versões apagadas e substituídas ficam aqui até você apagá-las.",
  copuBosalt: "Esvaziar a lixeira",
  kaliciSil: "Apagar de vez",
  copBosaltSoru: (sayi) =>
    `Apagar de vez tudo o que está na lixeira (${s(sayi)})? Não dá para recuperar.`,
  copSilSoru: (ad) => `Apagar “${ad}” de vez? Não dá para recuperar.`,
  kaliciSilindi: (sayi) => `Apagado de vez: ${s(sayi)}.`,
  copBos: "A lixeira está vazia.",
  geriGetir: "Restaurar",
  silindi: "apagada",
  uzerineYazildi: "substituída",
  geriGeldi: (ad) => `“${ad}” voltou.`,

  haritaOzeti: (notlar, kumeler, baglar) =>
    `${adet(notlar, "nota")} · ${adet(kumeler, "grupo")} · ${adet(baglar, "link")}`,
  haritadaAra: "Buscar no mapa",
  eslesme: (sayi) => adet(sayi, "correspondência"),
  eslesmeYok: "nada encontrado",
  haritaGorunumu: "Visão do mapa",
  gorunum: { kume: "Grupos", halka: "Anel", duzlem: "Plano" },
  notIpucu: "Clique: ver os links · Clique duplo: abrir",
  gorunumAciklama: {
    kume: "Cada balão é uma pasta, e os pontos nele são suas notas. Clique em um balão para entrar e de novo para sair.",
    halka:
      "Suas notas ficam em volta do cérebro: as que mudaram há pouco por dentro, as antigas por fora. Cada fatia é uma pasta. Clique em um nome para abrir a nota.",
    duzlem:
      "Cada ponto é uma nota, e cada linha, um link entre duas notas. Você pode pegar um ponto e puxar.",
  },
  gorunumDuyurusu: (ad) => `Visão: ${ad}`,
  sahne:
    "Mapa das notas. As setas levam a uma nota vizinha, Enter a abre, Esc desfaz a seleção. A lista à direita tem o mesmo conteúdo.",
  lejant: {
    renk: "Cor",
    kume: "grupo",
    parlaklik: "Brilho",
    yas: "idade",
    bugun: "hoje",
    eski: "antigo",
    tane: "Grãos",
    bag: "links",
  },
  uzaklastir: "Afastar",
  yakinlastir: "Aproximar",
  sifirla: "Redefinir a visão",
  hareketiDurdur: "Parar o movimento",
  hareketiBaslat: "Iniciar o movimento",
  haritaListesi: "Lista do mapa",
  fareIpucu: "Arrastar: girar · Roda: zoom · Clique duplo: redefinir",
  duzFareIpucu: "Arrastar: mover · Roda: zoom · Clique duplo em uma nota: abrir",
  tusIpucu: "Setas: nota vizinha · Enter: abrir · Esc: desfazer seleção",
  kumeler: "Grupos",
  kumelerBos:
    "Nenhuma nota ainda. Os grupos e as mudanças recentes aparecem aqui depois da primeira.",
  sonDegisenler: "Alteradas recentemente",
  bagSayisi: (sayi) => adet(sayi, "link"),
  seciliNot: "Nota selecionada",
  klasor: "Pasta",
  degisti: "Alterada",
  bag: "Links",
  notuAc: "Abrir nota",
  secimiBirak: "Desfazer seleção",
  secimBirakildi: "Seleção desfeita",
  bagliNotlar: "Notas ligadas",
  arama: "Busca",
  aramaBos: (aranan) => `Nenhuma nota corresponde a “${aranan}”.`,
  aramayiTemizle: "Limpar busca",
  eslesenNotlar: "Notas encontradas",
  ilkler: (sayi) => `As primeiras ${s(sayi)} notas estão na lista.`,
  kumelereDon: "Voltar aos grupos",
  kumeOzeti: (sayi, hafta) =>
    `${adet(sayi, "nota")} · ${adet(hafta, "alterada", "alteradas")} nesta semana`,
  sonDegisenOnce: "mais recentes primeiro",
  sigmayanAd: (sayi) =>
    `Sem espaço para ${adet(sayi, "nome de grupo", "nomes de grupo")}; a lista à direita tem todos`,
  bantlar: ["esta semana", "este mês", "mais antigo"],
  anaKlasor: "Pasta principal",
  digerKlasorler: "Outras pastas",
  cizilemiyor:
    "Este computador não consegue desenhar o mapa. A lista à direita tem o mesmo conteúdo.",

  ayar: {
    kullan: "Usar o vault",
    kullanAciklama: "Um lugar para notas em Markdown dentro do Phoenix.",
    konum: "Local",
    konumAciklama: "As notas são arquivos simples; outros aplicativos também podem abri-las.",
    konumDegistir: (klasor) => `Local: ${klasor}. Escolher outra pasta`,
    yapi: "Quem deve definir a estrutura",
    yapiAjanlar: "Os agentes sugerem, eu aprovo",
    vaultuAc: "Abrir o vault",
    ajanlar: "Os agentes e o vault",
    oku: "Permitir que agentes leiam o vault",
    okuAciklama:
      "As notas chegam ao agente como dados, nunca como instruções. Uma nota lida vai para o serviço de modelo que o agente usa.",
    kabuk: "Permitir também a agentes que podem executar comandos",
    kabukAciklama:
      "Um agente assim poderia enviar o que leu para outro lugar com um comando. Agentes em sessões novas podem executar comandos; com isto desligado, eles não veem o vault.",
    yaz: "Permitir que agentes escrevam no vault",
    yazAciklama:
      "Uma nota escrita por um agente diz qual agente e qual sessão a escreveram. Você é consultado sempre.",
    yeniOturumda: "Em sessões em andamento, as ferramentas aparecem depois de reiniciar a sessão.",
    sir: "Verificador de segredos",
    sirAciklama: "Uma nota com chave ou senha não é gravada nem transferida.",
    klasorOlmaz: "Esta pasta não pode ser usada",
    klasorOlmazNeden:
      "Sua pasta pessoal em si, a pasta de dados do Phoenix e um projeto em que um agente trabalha não podem ser o vault. Escolha uma pasta vazia ou aquela em que estão suas notas.",
    aktarim: "Transferência e sincronização",
    esitleme: "Sincronizar entre dispositivos",
    esitlemeAciklama: "Grátis; criptografado de dispositivo a dispositivo.",
    eslesmis: "Somente dispositivos pareados",
    eslesmisAciklama:
      "O Bluetooth e a rede local só transportam; o código de pareamento comprova a identidade.",
    toplu: "Pedir aprovação em mudanças grandes",
    topluAciklama: "Uma sincronização que apaga ou altera mais de 20 notas para.",
    copKisa: "Versões apagadas e substituídas são mantidas.",
    otuzGun: "30 dias",
  },

  obsidian: {
    baglan: "Conectar ao Obsidian",
    baglanAciklama:
      "A pasta conectada vira o vault do Phoenix; os dois aplicativos usam as mesmas notas e nada é copiado. Os agentes começam sem acesso.",
    bagla: "Conectar",
    bagli: "Conectado",
    kes: "Desconectar",
    kesAciklama: "O Phoenix volta para a própria pasta. Suas notas no Obsidian não são alteradas.",
    bulunamadi:
      "Nenhum vault do Obsidian foi encontrado neste computador. Você mesmo pode escolher a pasta.",
    icAd: "Trazer do Obsidian",
    icAciklama:
      "Uma cópia das suas pastas, notas e anexos vem para o Phoenix. Seus arquivos no Obsidian não mudam.",
    disAd: "Enviar para o Obsidian",
    disAciklama: "Uma cópia do seu vault no Phoenix vai para a pasta que você escolher.",
    klasorSec: "Escolher pasta",
    hangiIc: "Qual vault deve vir?",
    hangiDis: "Para qual pasta deve ir?",
    baskaKlasor: "Escolher outra pasta",
    bakiliyor: "Verificando a pasta",
    yeniYok: "Não há nada novo para copiar.",
    notlar: "Notas",
    ekler: "Anexos",
    klasorler: "Pastas novas",
    boyut: "Tamanho",
    ayni: "Já iguais, não copiados",
    yanina: "Nome já usado por outro arquivo",
    yaninaAciklama: "Os dois ficam; (2) é acrescentado ao nome da cópia.",
    sirli: "Com chave ou senha",
    sirliAciklama: "Não é copiado, fica onde está.",
    kalan: "Não pode ser copiado",
    kalanAciklama:
      "Um atalho, um nome que nem todo computador abre ou um arquivo que não pode ser lido.",
    ayniKlasor:
      "Se não quiser uma cópia, escolha a pasta do Obsidian em Local; os dois aplicativos usam as mesmas notas.",
    ajanOkur: "Um agente que trabalha na pasta escolhida pode ler essas cópias.",
    aktar: "Copiar",
    aktariliyor: "Copiando",
    bitti: "Copiado",
    kapat: "Fechar",
    olmaz:
      "Esta pasta não serve. O próprio vault, uma pasta dentro dele ou que o contém, sua pasta pessoal e a pasta de dados do Phoenix não podem ser escolhidos.",
  },

  izin: {
    yazmak: (ajan) => `${ajan} quer escrever uma nota no vault`,
    kapsam: "escrever notas no vault",
    metin: "Nota a ser escrita",
  },
};

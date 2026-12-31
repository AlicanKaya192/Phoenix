import { type DilSozleri, icinde, pesPese, tam } from "./dilSozleri";

export const ptBR: DilSozleri = {
  karsiliklar: {
    buyur: ["Estou ouvindo.", "Sim, estou ouvindo.", "Estou aqui, pode falar.", "Pode falar."],
    cekilir: ["Certo, até mais.", "Estou aqui se precisar."],
    durdu: "Parei.",
    izin: {
      komut: "Preciso executar um comando.",
      dosya: "Preciso alterar um arquivo.",
      program: "Preciso fazer algo em um programa aberto.",
      baska: "Preciso da sua permissão para isso.",
    },
    riskli: "Pode ser arriscado.",
    kabulMu: "Você permite?",
    basayimMi: (oge) => `“${oge}”, posso clicar?`,
    elinle: "Talvez não dê para desfazer, então confirme com a mão.",
    anlamadim: "Sim ou não?",
    sormam: "Certo, de agora em diante não pergunto mais.",
    sorarim: "Certo, vou voltar a perguntar.",
    aciyorum: "Abrindo.",
    devam: (baslik) => `Certo, vamos continuar com “${baslik}”.`,
    yeniSohbet: "Conversa nova, estou ouvindo.",
    sohbetYok: "Não encontrei essa conversa.",
    sesDuzeyi: (yuzde) => `Volume em ${yuzde} por cento.`,
    parlaklik: (yuzde) => `Brilho em ${yuzde} por cento.`,
    pil: (yuzde, sarjda) => `Bateria em ${yuzde} por cento${sarjda ? ", na tomada" : ""}.`,
    calanYok: "Não há nada tocando agora.",
    hangiSehir: "Para qual cidade?",
    neZaman: "Quando devo lembrar você?",
    bilgisayarAcayimMi:
      "Para isso preciso usar o seu computador, mas essa opção está desligada. Ligo, ou faço em segundo plano?",
    bilgisayarAcildi: "Liguei o uso do computador e já estou fazendo.",
    arkadaYapiyorum: "Certo, vou fazer em segundo plano.",
    arkadaOlmaz: "Não consigo fazer isso sem os seus programas.",
    vazgecildi: "Certo, deixa para lá.",
    bilgisayarAcilmadi: "Não consegui ligar. Dê uma olhada nas configurações.",
    tarayicida: (ad) => `Certo, vou abrir os sites com ${ad}.`,
    suAnki: (ad, caba) => `Agora é o ${ad}${caba ? `, esforço ${caba}` : ""}.`,
    modelOldu: (ad, caba) => `Certo, agora é o ${ad}${caba ? `, esforço ${caba}` : ""}.`,
    modelYok: "Não encontrei esse modelo.",
    modelOlmadi: "Não consegui trocar o modelo.",
    modelCalisiyor: "Posso trocar quando este trabalho terminar. Se quiser, diga pare antes.",
    oYapacak: (ad) => `Certo, ${ad} vai fazer isso.`,
    mikrofonKapandi: "O microfone está desligado. O botão da ilha liga de novo.",
    hatirlatmaz: (varMiydi) =>
      varMiydi ? "O lembrete foi cancelado." : "Não há lembrete marcado.",
  },
  hep: ["Certo.", "Claro.", "Já estou fazendo.", "Pode deixar."],
  saat: (saat) => `São ${saat}.`,
  tarih: (tarih) => `Hoje é ${tarih}.`,
  yaninda: /phoenix|por favor|obrigad[oa]|agora|então|bom|tá|ok|okay|ei|oi/,
  evet: pesPese(
    "sim|claro|pode|pode (?:sim|ser|fazer|ir)|isso|isso mesmo|certo|com certeza|permito|eu permito|permitir|autorizo|aceito|aprovado|concordo",
    "faça|faz(?: isso)?|continue|vai em frente|tudo bem|beleza|ok|yes|sim (?:pode|claro|faça|permito)",
  ),
  hayir: pesPese(
    "não|nao|não (?:pode|faça(?: isso)?|quero|permito|obrigad[oa])|nunca|de jeito nenhum|negado|recuso|espere?|pare|cancela(?:r)?|no",
  ),
  hepsineEvet: tam(
    "não (?:me )?pergunte mais(?: nada)?|(?:sim )?(?:permito|aceito|permita|aceite) tudo|faça tudo sem perguntar",
  ),
  yineSor: tam("(?:me )?pergunte (?:de novo|antes|primeiro)|volte a perguntar"),
  dur: tam(
    "pare|para|parar|pare (?:com isso|tudo)|chega|cancela(?: isso)?|cancelar|cancele|não faça isso|stop|já chega",
  ),
  sus: tam(
    "silêncio|cala a boca|fique quieto|chega|entendi|já entendi|eu sei|tá bom|pula|pare de falar",
  ),
  cekil: tam(
    "vá embora|vai embora|sai|saia|some|suma|se esconde|feche-se|durma|vai dormir|me deixa(?: em paz)?",
    "tchau|adeus|até (?:logo|mais|amanhã|breve|depois)|boa noite|é só isso|só isso|não me (?:ouça|escute)",
  ),
  sonSoz: tam(
    "não|não obrigad[oa]|obrigad[oa]|muito obrigad[oa]|nada|é só isso|só isso|tá bom|está bom",
  ),
  vazgec: tam("deixa(?: pra lá| para lá)?|esquece(?: isso)?|cancela(?:r)?|tanto faz|não precisa"),
  mikrofonKapat: tam("(?:desligue|desliga|desative|feche|fecha) o microfone"),
  soru: icinde(
    "que|quê|qual|quais|quem|como|por que|porque|onde|quando|quanto|quantos|quantas|procure|procura|pesquise|encontre|leia|mostre|mostra|explique|compare|verifique|conte|me diga",
  ),
  istek: icinde(
    "abra|abre|feche|fecha|escreva|escreve|desenhe|desenha|faça|faz|crie|cria|adicione|apague|exclua|mude|altere|corrija|inicie|execute|salve|envie|baixe|instale|copie|mova|traduza|calcule|coloque|toque|prepare",
  ),
  emirler: [
    ["saat", tam("que horas são(?: agora)?|me diga as horas|que hora é(?: agora)?")],
    ["tarih", tam("que dia é hoje|qual (?:é )?a data(?: de hoje)?|hoje é que dia|que data é hoje")],
    [
      "yeniSohbet",
      tam(
        "(?:abra |abre |comece |inicie )?(?:uma )?(?:nova conversa|conversa nova)|(?:abra )?(?:um )?novo chat",
      ),
    ],
    ["louder", tam("aumenta?(?:e)? o (?:som|volume)|mais alto")],
    ["quieter", tam("(?:abaixe|abaixa|diminua|diminui) o (?:som|volume)|mais baixo")],
    ["mute", tam("(?:desligue|desliga|tire|corte) o som|mudo|silenciar")],
    ["play", tam("(?:toque|toca|coloque|coloca|continue) (?:a |uma )?música")],
    ["pause", tam("(?:pare|para|pause|pausa) a música|pausa")],
    ["next", tam("próxima (?:música|faixa)|(?:pule|pula) (?:a |esta )?música")],
    ["previous", tam("(?:música|faixa) anterior")],
    [
      "battery",
      tam(
        "quanto (?:tem )?de bateria(?: eu tenho| resta| tem)?|como está a bateria|nível da bateria",
      ),
    ],
  ],
  ac: [/^(?:abra|abre|inicie) (?:o programa |o aplicativo |o |a )?(.+)$/u],
};

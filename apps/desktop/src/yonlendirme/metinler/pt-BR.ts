import type { YonlendirmeMetinleri } from "./tr";

export const ptBR: YonlendirmeMetinleri = {
  eklerle: "Encontrar também outras formas da palavra",
  eklerleAciklama:
    "Uma regra com “teste” também vale para “testes”, em todos os idiomas do Phoenix. Com isto desligado, só conta a própria palavra.",
  baslik: "Escolha do modelo por regras",
  anahtar: "Escolher o modelo pelo tamanho da tarefa",
  uyari:
    "Com isso ligado, cada tarefa vai para o modelo escolhido pelas suas regras; a tarefa e o código podem ir para outro provedor.",
  acBasligi: "Deixar as regras escolherem o modelo?",
  acNotu: "Nenhuma regra vale em uma conversa cujo modelo você mesmo escolheu.",
  ac: "Ligar",

  kurallar: "Regras · de cima para baixo, a primeira que combina escolhe",
  ornek: "exemplo: com a chave ligada",
  sira: "Ordem",
  kosul: "Condição",
  kademeVeModel: "Nível e modelo",
  kademeler: { light: "Leve", medium: "Médio", heavy: "Pesado" },
  bos: "Ainda não há regras. Sem regra, toda conversa nova começa com o modelo abaixo.",
  hicbiri: "Se nenhuma combinar",
  hicbiriAciklama: "Uma conversa nova começa com este; a aberta mantém o modelo.",
  varsayilaniDuzenle: "Editar a linha sem combinação",
  secenekler: (kural) => `${kural}: opções`,
  duzenle: "Editar",
  yukari: "Mover para cima",
  asagi: "Mover para baixo",
  kendiSecer: (ajan) => `${ajan} · escolhe o próprio modelo`,
  tasindi: (kural, sira) => `${kural}: agora é a número ${sira}`,

  isTarifi: "Tarefa",
  isTarifiOrnegi: "Escreva uma tarefa; nada começa, você só vê qual regra escolheria.",
  planAcikmis: "Testar como se um plano viesse antes",
  secenKural: "Regra que escolhe:",
  eslesenYok: "Nenhuma regra combina:",
  sorulur: "você é consultado antes",

  yukseltme: "Subir de nível",
  sor: "Perguntar antes de usar um modelo mais caro",
  sorAciklama: "Se uma regra escolher um nível mais caro, a tarefa para e você é consultado.",

  ozet: {
    biri: (kelimeler) => `se uma destas aparecer: ${kelimeler}`,
    hepsi: (kelimeler) => `se todas estas aparecerem: ${kelimeler}`,
    uzunluk: {
      enAz: (n) => `se a mensagem tiver pelo menos ${n} caracteres`,
      enCok: (n) => `se a mensagem tiver no máximo ${n} caracteres`,
      arasi: (a, b) => `se a mensagem tiver de ${a} a ${b} caracteres`,
    },
    dosya: {
      enAz: (n) => `se houver pelo menos ${n} arquivos`,
      enCok: (n) => `se houver no máximo ${n} arquivos`,
      arasi: (a, b) => `se houver de ${a} a ${b} arquivos`,
    },
    plan: "se um plano vier antes",
  },

  form: {
    yeni: "Adicionar regra",
    duzenle: "Editar regra",
    varsayilan: "Se nenhuma combinar",
    ad: "Condição",
    adYardimi: "Com as suas palavras. Quem decide são os campos abaixo.",
    biri: "Uma destas palavras aparece",
    hepsi: "Todas estas palavras aparecem",
    kelimeYardimi: "Separe com vírgulas. Palavras inteiras, maiúsculas ou minúsculas.",
    uzunluk: "Tamanho da mensagem, caracteres",
    dosya: "Arquivos anexados ou citados",
    enAz: "no mínimo",
    enCok: "no máximo",
    plan: "Um plano precisa vir antes",
    kademe: "Nível",
    kademeYardimi: "Você define a ordem de custo; o Phoenix não conhece preços.",
    ajan: "Agente",
    model: "Modelo",
    modelYukleniyor: "A lista de modelos está chegando",
    modelAlinamadi: "Não foi possível ler a lista de modelos",
    listedeYok: "fora da lista",
    kaydet: "Salvar",
    eksik: {
      ad: "Dê um nome à condição.",
      kosul: "Preencha pelo menos uma condição.",
      sira: "O mínimo não pode ser maior que o máximo.",
      model: "Escolha um modelo.",
    },
  },

  sorun: {
    locked_by_policy: (ajan) => `O arquivo de política não permite ${ajan}`,
    agent_not_ready: (ajan) => `${ajan} não está conectado`,
    model_gone: (model) => `Este modelo não está mais na lista: ${model}`,
    local_model_off: (model) => `Este modelo local não está ligado: ${model}`,
    needs_project: (ajan) => `${ajan} não trabalha sem projeto`,
  },

  kart: {
    baslik: "Passar para um modelo mais caro?",
    kural: (no, ad) => `regra ${no} · ${ad}`,
    kademe: (once, sonra) => `${once} → ${sonra} na sua ordem`,
    kademesiz: (sonra) => `${sonra} na sua ordem`,
    evet: (model) => `Sim, usar ${model} nesta tarefa`,
    hayir: (model) => `Não, continuar com ${model}`,
    hayirYeni: (model) => `Não, começar com ${model}`,
    not: "Sua mensagem não foi enviada. O modelo não muda sem a sua aprovação.",
    durdu: "Mensagem não enviada",
    durduNotu:
      "A regra não foi pulada e nenhum outro modelo foi tentado. Corrija a regra ou o agente e envie de novo.",
    kurallariAc: "Abrir as regras",
  },

  secti: {
    picked: (no) => `escolhido pela regra ${no}`,
    approved: (no) => `regra ${no} · você aprovou`,
    declined: (no) => `regra ${no} · você recusou`,
    other_agent: (no) => `regra ${no} · quer outro agente, sem mudança`,
    varsayilan: "nenhuma regra combinou",
  },
  kuralNo: (no) => `regra ${no}`,

  kurallarSecsin: "Deixar as regras escolherem",
  cip: "As regras escolhem o modelo",
};

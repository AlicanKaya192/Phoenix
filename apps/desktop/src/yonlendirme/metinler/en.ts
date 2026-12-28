import type { YonlendirmeMetinleri } from "./tr";

export const en: YonlendirmeMetinleri = {
  eklerle: "Find words in their other forms too",
  eklerleAciklama:
    "A rule with “test” also matches “tests” and “testing”, in every language of Phoenix. When this is off, only the word itself counts.",
  baslik: "Model routing",
  anahtar: "Pick the model by the size of the task",
  uyari:
    "Once on, each task goes to the model your rules pick; the task and the code may go to another provider.",
  acBasligi: "Let the rules pick the model?",
  acNotu: "Rules stay out of a chat whose model you picked yourself.",
  ac: "Turn on",

  kurallar: "Rules · from the top, the first match picks",
  ornek: "example: with the switch on",
  sira: "Order",
  kosul: "Condition",
  kademeVeModel: "Tier and model",
  kademeler: { light: "Light", medium: "Medium", heavy: "Heavy" },
  bos: "No rules yet. Without one, every new chat starts with the model below.",
  hicbiri: "If none matches",
  hicbiriAciklama: "A new chat starts with this; an open chat keeps its model.",
  varsayilaniDuzenle: "Edit the row for no match",
  secenekler: (kural) => `${kural}: options`,
  duzenle: "Edit",
  yukari: "Move up",
  asagi: "Move down",
  kendiSecer: (ajan) => `${ajan} · picks its own model`,
  tasindi: (kural, sira) => `${kural}: now number ${sira}`,

  isTarifi: "Task",
  isTarifiOrnegi: "Write a task; nothing starts, you only see which rule would pick.",
  planAcikmis: "Try as if a plan came first",
  secenKural: "Rule that picks:",
  eslesenYok: "No rule matches:",
  sorulur: "you are asked first",

  yukseltme: "Going up",
  sor: "Ask before moving to a more expensive model",
  sorAciklama: "If a rule picks a more expensive tier, the task stops and you are asked.",

  ozet: {
    biri: (kelimeler) => `if one of these appears: ${kelimeler}`,
    hepsi: (kelimeler) => `if all of these appear: ${kelimeler}`,
    uzunluk: {
      enAz: (n) => `if the message has at least ${n} characters`,
      enCok: (n) => `if the message has at most ${n} characters`,
      arasi: (a, b) => `if the message has ${a} to ${b} characters`,
    },
    dosya: {
      enAz: (n) => `if there are at least ${n} files`,
      enCok: (n) => `if there are at most ${n} files`,
      arasi: (a, b) => `if there are ${a} to ${b} files`,
    },
    plan: "if a plan comes first",
  },

  form: {
    yeni: "Add rule",
    duzenle: "Edit rule",
    varsayilan: "If none matches",
    ad: "Condition",
    adYardimi: "Put it in your own words. The fields below decide what matches.",
    biri: "One of these words appears",
    hepsi: "All of these words appear",
    kelimeYardimi: "Separate with commas. Whole words are looked for, in any case.",
    uzunluk: "Message length, characters",
    dosya: "Files added or named",
    enAz: "at least",
    enCok: "at most",
    plan: "A plan has to come first",
    kademe: "Tier",
    kademeYardimi: "You set the order of cost; Phoenix knows no prices.",
    ajan: "Agent",
    model: "Model",
    modelYukleniyor: "The model list is on its way",
    modelAlinamadi: "The model list could not be read",
    listedeYok: "not in the list",
    kaydet: "Save",
    eksik: {
      ad: "Give the condition a name.",
      kosul: "Fill in at least one condition.",
      sira: "“At least” cannot be more than “at most”.",
      model: "Pick a model.",
    },
  },

  sorun: {
    locked_by_policy: (ajan) => `The policy file does not allow ${ajan}`,
    agent_not_ready: (ajan) => `${ajan} is not connected`,
    model_gone: (model) => `This model is no longer in the list: ${model}`,
    local_model_off: (model) => `This local model is not switched on: ${model}`,
    needs_project: (ajan) => `${ajan} does not work without a project`,
  },

  kart: {
    baslik: "Move to a more expensive model?",
    kural: (no, ad) => `rule ${no} · ${ad}`,
    kademe: (once, sonra) => `${once} → ${sonra} in your order`,
    kademesiz: (sonra) => `${sonra} in your order`,
    evet: (model) => `Yes, move to ${model} for this task`,
    hayir: (model) => `No, go on with ${model}`,
    hayirYeni: (model) => `No, start with ${model}`,
    not: "Your message was not sent. The model does not change unless you say so.",
    durdu: "Message not sent",
    durduNotu:
      "The rule was not skipped and no other model was tried. Fix the rule or the agent, then send again.",
    kurallariAc: "Open the rules",
  },

  secti: {
    picked: (no) => `picked by rule ${no}`,
    approved: (no) => `rule ${no} · you said yes`,
    declined: (no) => `rule ${no} · you said no`,
    other_agent: (no) => `rule ${no} · wants another agent, unchanged`,
    varsayilan: "no rule matched",
  },
  kuralNo: (no) => `rule ${no}`,

  kurallarSecsin: "Let the rules pick",
  cip: "Rules pick the model",
};

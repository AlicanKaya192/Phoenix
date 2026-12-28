import type { YonlendirmeMetinleri } from "./tr";

export const fr: YonlendirmeMetinleri = {
  eklerle: "Trouver aussi les autres formes des mots",
  eklerleAciklama:
    "Une règle avec « test » correspond aussi à « tests », dans toutes les langues de Phoenix. Si c'est désactivé, seul le mot lui-même compte.",
  baslik: "Choix du modèle par règles",
  anahtar: "Choisir le modèle selon la taille de la tâche",
  uyari:
    "Une fois activé, chaque tâche va au modèle choisi par vos règles ; la tâche et le code peuvent aller chez un autre fournisseur.",
  acBasligi: "Laisser les règles choisir le modèle ?",
  acNotu: "Aucune règle ne s'applique à une discussion dont vous avez choisi le modèle.",
  ac: "Activer",

  kurallar: "Règles · de haut en bas, la première qui correspond choisit",
  ornek: "exemple : interrupteur activé",
  sira: "Ordre",
  kosul: "Condition",
  kademeVeModel: "Niveau et modèle",
  kademeler: { light: "Léger", medium: "Moyen", heavy: "Lourd" },
  bos: "Aucune règle. Sans règle, chaque nouvelle discussion démarre avec le modèle ci-dessous.",
  hicbiri: "Si aucune ne correspond",
  hicbiriAciklama:
    "Une nouvelle discussion démarre ainsi ; une discussion ouverte garde son modèle.",
  varsayilaniDuzenle: "Modifier la ligne sans correspondance",
  secenekler: (kural) => `${kural} : options`,
  duzenle: "Modifier",
  yukari: "Monter",
  asagi: "Descendre",
  kendiSecer: (ajan) => `${ajan} · choisit son modèle`,
  tasindi: (kural, sira) => `${kural} : désormais numéro ${sira}`,

  isTarifi: "Tâche",
  isTarifiOrnegi: "Écrivez une tâche ; rien ne démarre, vous voyez seulement la règle qui choisit.",
  planAcikmis: "Tester comme si un plan venait d'abord",
  secenKural: "Règle qui choisit :",
  eslesenYok: "Aucune règle ne correspond :",
  sorulur: "on vous demande d'abord",

  yukseltme: "Niveau supérieur",
  sor: "Demander avant de passer à un modèle plus cher",
  sorAciklama:
    "Si une règle choisit un niveau plus cher, la tâche s'arrête et la question vous est posée.",

  ozet: {
    biri: (kelimeler) => `si l'un de ces mots apparaît : ${kelimeler}`,
    hepsi: (kelimeler) => `si tous ces mots apparaissent : ${kelimeler}`,
    uzunluk: {
      enAz: (n) => `si le message a au moins ${n} caractères`,
      enCok: (n) => `si le message a au plus ${n} caractères`,
      arasi: (a, b) => `si le message a de ${a} à ${b} caractères`,
    },
    dosya: {
      enAz: (n) => `s'il y a au moins ${n} fichiers`,
      enCok: (n) => `s'il y a au plus ${n} fichiers`,
      arasi: (a, b) => `s'il y a de ${a} à ${b} fichiers`,
    },
    plan: "si un plan vient d'abord",
  },

  form: {
    yeni: "Ajouter une règle",
    duzenle: "Modifier la règle",
    varsayilan: "Si aucune ne correspond",
    ad: "Condition",
    adYardimi: "Avec vos mots. Ce sont les champs ci-dessous qui décident.",
    biri: "L'un de ces mots apparaît",
    hepsi: "Tous ces mots apparaissent",
    kelimeYardimi: "Séparez par des virgules. Mots entiers, majuscules ou minuscules.",
    uzunluk: "Longueur du message, caractères",
    dosya: "Fichiers ajoutés ou cités",
    enAz: "au moins",
    enCok: "au plus",
    plan: "Un plan doit venir d'abord",
    kademe: "Niveau",
    kademeYardimi: "Vous fixez l'ordre des coûts ; Phoenix ne connaît aucun prix.",
    ajan: "Agent",
    model: "Modèle",
    modelYukleniyor: "La liste des modèles arrive",
    modelAlinamadi: "La liste des modèles n'a pas pu être lue",
    listedeYok: "absent de la liste",
    kaydet: "Enregistrer",
    eksik: {
      ad: "Donnez un nom à la condition.",
      kosul: "Remplissez au moins une condition.",
      sira: "« Au moins » ne peut pas dépasser « au plus ».",
      model: "Choisissez un modèle.",
    },
  },

  sorun: {
    locked_by_policy: (ajan) => `Le fichier de politique n'autorise pas ${ajan}`,
    agent_not_ready: (ajan) => `${ajan} n'est pas connecté`,
    model_gone: (model) => `Ce modèle n'est plus dans la liste : ${model}`,
    local_model_off: (model) => `Ce modèle local n'est pas activé : ${model}`,
    needs_project: (ajan) => `${ajan} ne travaille pas sans projet`,
  },

  kart: {
    baslik: "Passer à un modèle plus cher ?",
    kural: (no, ad) => `règle ${no} · ${ad}`,
    kademe: (once, sonra) => `${once} → ${sonra} dans votre ordre`,
    kademesiz: (sonra) => `${sonra} dans votre ordre`,
    evet: (model) => `Oui, passer à ${model} pour cette tâche`,
    hayir: (model) => `Non, continuer avec ${model}`,
    hayirYeni: (model) => `Non, commencer avec ${model}`,
    not: "Votre message n'a pas été envoyé. Le modèle ne change pas sans votre accord.",
    durdu: "Message non envoyé",
    durduNotu:
      "La règle n'a pas été sautée et aucun autre modèle n'a été essayé. Corrigez la règle ou l'agent, puis renvoyez.",
    kurallariAc: "Ouvrir les règles",
  },

  secti: {
    picked: (no) => `choisi par la règle ${no}`,
    approved: (no) => `règle ${no} · vous avez accepté`,
    declined: (no) => `règle ${no} · vous avez refusé`,
    other_agent: (no) => `règle ${no} · veut un autre agent, inchangé`,
    varsayilan: "aucune règle ne correspond",
  },
  kuralNo: (no) => `règle ${no}`,

  kurallarSecsin: "Laisser choisir les règles",
  cip: "Les règles choisissent le modèle",
};

import { type DilSozleri, icinde, pesPese, tam } from "./dilSozleri";

export const fr: DilSozleri = {
  karsiliklar: {
    buyur: ["Je t’écoute.", "Oui, je t’écoute.", "Je suis là, dis-moi.", "Vas-y."],
    cekilir: ["D’accord, à plus tard.", "Je suis là si tu as besoin de moi."],
    durdu: "C’est arrêté.",
    izin: {
      komut: "Je dois exécuter une commande.",
      dosya: "Je dois modifier un fichier.",
      program: "Je dois agir dans un programme ouvert.",
      baska: "J’ai besoin de ta permission pour ça.",
    },
    riskli: "Ça peut être risqué.",
    kabulMu: "Tu es d’accord ?",
    basayimMi: (oge) => `« ${oge} », je clique dessus ?`,
    elinle: "Ce ne sera peut-être pas réversible. Confirme-le à la main.",
    anlamadim: "C’est oui ou c’est non ?",
    sormam: "D’accord, je ne demande plus à partir de maintenant.",
    sorarim: "D’accord, je demanderai à nouveau.",
    aciyorum: "Je l’ouvre.",
    devam: (baslik) => `D’accord, on continue avec « ${baslik} ».`,
    yeniSohbet: "Nouvelle discussion, je t’écoute.",
    sohbetYok: "Je n’ai pas trouvé cette discussion.",
    sesDuzeyi: (yuzde) => `Volume à ${yuzde} pour cent.`,
    parlaklik: (yuzde) => `Luminosité à ${yuzde} pour cent.`,
    pil: (yuzde, sarjda) => `Batterie à ${yuzde} pour cent${sarjda ? ", branchée" : ""}.`,
    calanYok: "Rien n’est en cours de lecture.",
    hangiSehir: "Pour quelle ville ?",
    neZaman: "Quand dois-je te le rappeler ?",
    bilgisayarAcayimMi:
      "Pour ça, je dois utiliser ton ordinateur, mais c’est désactivé. Je l’active, ou je le fais en arrière-plan ?",
    bilgisayarAcildi: "J’ai activé l’utilisation de l’ordinateur, je m’en occupe.",
    arkadaYapiyorum: "D’accord, je le fais en arrière-plan.",
    arkadaOlmaz: "Je ne peux pas le faire sans tes programmes.",
    vazgecildi: "D’accord, je laisse tomber.",
    bilgisayarAcilmadi: "Je n’ai pas pu l’activer. Regarde dans les réglages.",
    tarayicida: (ad) => `D’accord, j’ouvrirai les sites avec ${ad}.`,
    suAnki: (ad, caba) => `En ce moment, c’est ${ad}${caba ? `, effort ${caba}` : ""}.`,
    modelOldu: (ad, caba) => `D’accord, maintenant c’est ${ad}${caba ? `, effort ${caba}` : ""}.`,
    modelYok: "Je n’ai pas trouvé ce modèle.",
    modelOlmadi: "Je n’ai pas pu changer de modèle.",
    modelCalisiyor: "Je pourrai changer quand ce travail sera fini. Sinon, dis d’abord stop.",
    oYapacak: (ad) => `D’accord, ${ad} va s’en charger.`,
    mikrofonKapandi: "Le micro est coupé. Le bouton de l’îlot le rallume.",
    hatirlatmaz: (varMiydi) =>
      varMiydi ? "Le rappel est annulé." : "Aucun rappel n’est programmé.",
  },
  hep: ["D’accord.", "Bien sûr.", "Je m’en occupe.", "Ça marche."],
  saat: (saat) => `Il est ${saat}.`,
  tarih: (tarih) => `Nous sommes le ${tarih}.`,
  yaninda: /phoenix|s'il te plaît|s'il vous plaît|merci|maintenant|bon|bien|alors|ok|okay|hé/,
  evet: pesPese(
    "oui|ouais|oui (?:vas-y|bien sûr|d'accord|fais-le)|vas-y|d'accord|bien sûr|certainement|exactement|absolument",
    "j'accepte|je suis d'accord|autorise|j'autorise|fais-le|accepté|continue|ça marche|yes",
  ),
  hayir: pesPese(
    "non|nan|non (?:merci|pas ça|arrête|ne fais pas ça)|pas du tout|jamais|surtout pas|refuse|je refuse|ne fais pas ça|ne le fais pas",
    "attends|arrête|stop|annule|no",
  ),
  hepsineEvet: tam(
    "ne (?:me )?demande plus(?: rien)?|(?:oui )?(?:accepte|autorise|j'accepte|j'autorise) tout|fais tout sans (?:me )?demander",
  ),
  yineSor: tam("demande-moi (?:à nouveau|d'abord|avant)|redemande(?:-moi)?"),
  dur: tam(
    "stop|arrête(?: ça| tout)?|arrête-toi|annule(?: ça)?|ça suffit|non arrête|halte|laisse tomber",
  ),
  sus: tam(
    "tais-toi|silence|chut|c'est bon|j'ai compris|compris|je sais|passe|ça suffit|arrête de parler",
  ),
  cekil: tam(
    "va-t'en|pars|retire-toi|cache-toi|ferme-toi|disparais|dors|va dormir|laisse-moi(?: tranquille)?",
    "au revoir|salut|à (?:plus tard|plus|bientôt|demain|tout à l'heure)|bonne nuit|c'est tout|ne m'écoute plus",
  ),
  sonSoz: tam("non|non merci|merci|merci beaucoup|rien|c'est tout|c'est bon|ça ira"),
  vazgec: tam("laisse tomber|oublie(?: ça)?|annule|peu importe|tant pis|non finalement"),
  mikrofonKapat: tam("(?:coupe|éteins|ferme|désactive) (?:le |ton )?(?:micro|microphone)"),
  soru: icinde(
    "que|quoi|quel(?:le)?s?|qui|comment|pourquoi|où|quand|combien|est-ce|qu'est-ce|cherche|trouve|lis|montre|explique|compare|vérifie|dis-moi",
  ),
  istek: icinde(
    "ouvre|ferme|écris|dessine|fais|crée|ajoute|supprime|efface|change|modifie|corrige|lance|démarre|enregistre|envoie|télécharge|installe|copie|déplace|traduis|calcule|mets|joue|prépare",
  ),
  emirler: [
    ["saat", tam("quelle heure est-il|il est quelle heure|donne-moi l'heure|dis-moi l'heure")],
    [
      "tarih",
      tam(
        "quel jour (?:sommes-nous|on est|est-on)(?: aujourd'hui)?|on est quel jour(?: aujourd'hui)?|quelle est la date(?: d'aujourd'hui| aujourd'hui)?|on est le combien",
      ),
    ],
    [
      "yeniSohbet",
      tam(
        "(?:ouvre |commence |démarre )?(?:une )?nouvelle (?:discussion|conversation)|(?:ouvre )?(?:un )?nouveau chat",
      ),
    ],
    [
      "louder",
      tam("(?:mets |monte )?(?:le (?:son|volume) )?plus fort|(?:monte|augmente) le (?:son|volume)"),
    ],
    [
      "quieter",
      tam("(?:mets )?(?:le (?:son|volume) )?moins fort|(?:baisse|diminue) le (?:son|volume)"),
    ],
    ["mute", tam("coupe le son|(?:en )?muet")],
    [
      "play",
      tam("(?:mets|lance|joue) (?:de )?la musique|(?:reprends|continue) la (?:musique|chanson)"),
    ],
    ["pause", tam("(?:arrête|coupe|mets en pause) la (?:musique|chanson)|pause")],
    ["next", tam("(?:la )?(?:chanson|piste|musique) suivante|(?:le )?(?:titre|morceau) suivant")],
    [
      "previous",
      tam("(?:la )?(?:chanson|piste|musique) précédente|(?:le )?(?:titre|morceau) précédent"),
    ],
    [
      "battery",
      tam(
        "(?:il reste )?combien de batterie(?: il reste| me reste-t-il)?|(?:quel est le )?niveau de (?:la )?batterie",
      ),
    ],
  ],
  ac: [/^(?:ouvre|lance|démarre)(?:-moi)? (?:l'application |le programme |le |la |les |l')?(.+)$/u],
};

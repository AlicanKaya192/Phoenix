import type { EkipMetinleri } from "./tr";

export const fr: EkipMetinleri = {
  model: "IA et modèle",
  modelAciklama:
    "Une nouvelle discussion avec cet agent s'ouvre avec ce modèle ; vous pouvez le changer dans la discussion.",
  modelYok: "Sans choix, le dernier modèle utilisé est repris.",
  modelsiz: "Retirer le choix",
  bolumler: "Agents et rôles",
  ajanlar: "Agents",
  roller: "Rôles",
  yeniAjan: "Nouvel agent",
  yeniRol: "Nouveau rôle",
  yeniAjanAdi: "Nouvel agent",
  yeniRolAdi: "Nouveau rôle",
  ajanSayisi: (n) => `${n} ${n > 1 ? "agents" : "agent"}`,
  rolSayisi: (n) => `${n} ${n > 1 ? "rôles" : "rôle"}`,
  kuralSayisi: (n) => `${n} ${n > 1 ? "règles" : "règle"}`,
  yetkiSayisi: (n) => `${n} ${n > 1 ? "droits" : "droit"}`,
  rolsuz: "Sans rôle",
  rolBulunamadi: "rôle introuvable",
  kimsede: "aucun agent ne l'a",
  ajanIpucu:
    "Un agent ne dépend pas du modèle : quel que soit celui qui tourne, ce nom, ce rôle et ces règles s'appliquent. Les agents ne peuvent modifier ni leur définition ni leurs droits.",
  rolIpucu:
    "Un rôle fixe une limite aux droits d'un agent et lui donne une consigne. Il ne fait que retirer, jamais ajouter.",
  ajanYok: "Aucun agent pour l'instant",
  ajanYokAciklama:
    "Ajoutez un agent et décidez de son nom, de ses règles et de ce qu'il peut faire. Un nouvel agent ne fait que lire des fichiers.",
  rolYok: "Aucun rôle pour l'instant",
  rolYokAciklama:
    "Ajoutez votre propre rôle ou partez d'un rôle prêt. Un rôle prêt n'est donné à aucun agent de lui-même.",
  ekle: "Ajouter",
  cogalt: "Dupliquer",
  sil: "Supprimer",
  degistir: "Changer",
  ajanAdi: "Nom de l'agent",
  rolAdi: "Nom du rôle",
  tanitim: "Présentation",
  tanitimAciklama: "une phrase avec laquelle l'agent se présente",
  rol: "Rôle",
  rolKayip:
    "Le rôle de cet agent n'existe plus. Tant que vous ne lui en donnez pas un autre ou ne retirez pas le rôle, il ne peut utiliser aucun outil.",
  kurallar: "Règles (conseil) · propres à cet agent, le modèle peut ne pas les suivre",
  kuralYok: "Aucune règle propre à cet agent.",
  yetkiler: "Droits (imposés) · Phoenix les impose, l'agent ne peut pas les changer",
  yetki: {
    read_files: "Lire des fichiers",
    write_files: "Écrire des fichiers",
    run_commands: "Commandes shell",
    use_web: "Web",
  },
  rolDaraltti: "limité par le rôle",
  ajandaKapali: "désactivé pour l'agent ; un rôle ne l'ouvre pas",
  programlar: "Avec quoi il démarre",
  baslar: "démarre",
  baslatilmaz: "n'est pas démarré",
  codexNeden:
    "Codex ne demande rien à Phoenix quand il lit des fichiers, lance des commandes qui ne font que lire ou cherche sur le web. Si l'un de ces droits est désactivé, il ne peut pas être imposé : cet agent n'est donc pas démarré avec Codex.",
  rolAlanlar: "Agents ayant ce rôle",
  talimat: "Consigne",
  talimatAciklama: "une ligne donnée aux agents qui ont ce rôle",
  sinir: "Limite des droits",
  hangiAjan: "Agent du tableau",
  yetkiSutunu: "Droit",
  ajanSutunu: "Droit de l'agent",
  ajaninYetkisi: (ad) => `Droit de l'agent (${ad})`,
  rolSiniri: "Limite du rôle",
  gecerli: "En vigueur",
  acik: "activé",
  kapali: "désactivé",
  kimeSorar: "À qui il demande s’il est bloqué",
  kimeSorarAciklama:
    "Si un agent de ce rôle est dans la salle, il est interrogé d’abord ; sans réponse, c’est vous. Il pose une question et n’obtient aucune autorisation.",
  sana: "À vous",
  sinirAciklama:
    "Ce qui est en vigueur est ce que l'agent et le rôle autorisent tous les deux. Un rôle n'ouvre pas ce qui est désactivé pour l'agent.",
  yetkiDegismez: "Les droits d'aucun agent ne changent.",
  yetkiAcilir: "Le rôle ne retiendra plus ces droits, ils s'ouvrent :",
  rolDegisir: (ad) => `Passer au rôle « ${ad} » ?`,
  rolAlinir: "Laisser l'agent sans rôle ?",
  rolSilBasligi: (ad) => `Supprimer le rôle « ${ad} » ?`,
  ajanSilBasligi: (ad) => `Supprimer « ${ad} » ?`,
  ajanSilAciklama:
    "Les sessions ouvertes avec cet agent restent dans la liste mais ne peuvent plus utiliser aucun outil.",
  kurallariDaSilinir: (n) =>
    n > 1
      ? `Ses ${n} règles propres sont aussi supprimées.`
      : "Sa règle propre est aussi supprimée.",
  kimOlarak: "Travaille comme",
  ajansiz: "Sans agent",
  programlaOlmaz: (program) => `pas démarré avec ${program}`,
  ipucuOlmaz: (ad, program) =>
    `${ad} n'est pas démarré avec ${program} ; choisissez un autre programme ou agent`,
  karakter: "Personnage",
  karakterYok: "Sans personnage",
  karakterler: {
    damla: "Goutte curieuse",
    bulut: "Nuage endormi",
    kaktus: "Cactus étonné",
    kup: "Cube tout en dents",
    kabak: "Citrouille à moustache",
    mantar: "Champignon à lunettes",
    ahtapot: "Poulpe à chapeau",
    limon: "Citron grognon",
    tas: "Caillou hilare",
    yumurta: "Œuf rêveur",
    kurbaga: "Grenouille mélomane",
    alev: "Flamme espiègle",
  },
  hazirRoller: {
    planlayici: {
      name: "Planificateur",
      instruction:
        "Découpe le travail en petites étapes et écris le plan ; ne modifie pas les fichiers toi-même.",
    },
    uygulayici: {
      name: "Réalisateur",
      instruction: "Réalise l'étape donnée, lance ses tests et dis brièvement ce que tu as fait.",
    },
    inceleyici: {
      name: "Relecteur",
      instruction:
        "Lis le diff et signale chaque problème avec sa ligne ; ne modifie pas le code toi-même.",
    },
    belgeci: {
      name: "Documentaliste",
      instruction:
        "Consigne ce qui a été fait dans la documentation et le journal des versions ; n'écris pas de code.",
    },
  },
};

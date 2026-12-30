import type { YardimMetinleri } from "./tr";

export const fr: YardimMetinleri = {
  buNe: (ad) => `${ad} : qu'est-ce que c'est`,
  neyiDegistirir: "Ce que ça change",
  kabukKomutlari: {
    ne: "Les commandes que l'agent exécute dans un terminal : tests, installations, git.",
    degisen:
      "« Demander à chaque fois » vous soumet chaque commande. « Ne pas demander pour les commandes sûres » laisse passer celles qui ne font que lire. « Ne pas demander » ne vous soumet que celles qui semblent destructrices ; vos règles d'interdiction s'appliquent toujours. Les commandes que Codex ne soumet pas sont en dehors. Les règles lisent le texte de la commande ; elles ne voient pas une commande qui atteint un fichier sans le nommer.",
  },
  dosyaYazma: {
    ne: "Quand l'agent crée ou modifie un fichier.",
    degisen:
      "« Demander à chaque fois » vous soumet chaque modification. « Libre dans le projet » laisse passer les fichiers ordinaires du projet ; les fichiers extérieurs, les réglages et les scripts sont toujours demandés.",
  },
  codexOnayi: {
    ne: "Quand Codex vous consulte avant d'agir.",
    degisen:
      "Une action qu'il ne demande pas n'arrive jamais à Phoenix : vos règles ne s'y appliquent pas. Un choix plus souple vaut dès votre prochain message, un choix plus strict arrête aussitôt le travail en cours.",
  },
  codexYazma: {
    ne: "Où Codex peut modifier des fichiers.",
    degisen:
      "Avec « Lecture seule », les modifications de fichiers sont refusées. « Écrire partout » ouvre aussi l'extérieur du projet.",
  },
  sikiModAdi: "Mode strict",
  sikiMod: {
    ne: "Le travail lancé depuis le téléphone suit uniquement les règles enregistrées dans Phoenix.",
    degisen:
      "La liste d'autorisations propre à l'agent ne compte pas ici. Ne peut pas être désactivé.",
  },
};

import type { SeslenmeMetinleri } from "./tr";

export const fr: SeslenmeMetinleri = {
  kime: "À qui s’adresser",
  onaGider: "Reçoit la dernière réponse et votre texte",
  onunlaBaslar: "La conversation commence avec lui",
  hazirDegil: (ad: string) =>
    `${ad} n’est pas disponible pour le moment. Vous pouvez le connecter dans Réglages › Comptes et modèles.`,
  turSuruyor: "Attendez la fin de ce tour pour vous adresser à un autre agent.",
  eklerGitmez:
    "Les images et les fichiers ne sont pas transmis à un autre agent. Retirez-les et renvoyez.",
};

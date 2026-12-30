import type { AdaSorMetinleri } from "./tr";

export const fr: AdaSorMetinleri = {
  yerTutucu: "Demander à Phoenix",
  devam: "Continuer",
  gonder: "Demander",
  kapat: "Fermer (Échap)",
  yeni: "Nouvelle question",
  secim: (secili) => `IA et modèle : ${secili}`,
  yer: (secili) => `Où elle travaille : ${secili}`,
  yerler: "Où elle travaille",
  projesiz: "Sans projet",
  projeGerek: (ajan) =>
    `${ajan} ne peut pas travailler sans projet : rien ne permet de le garder dans un dossier. Ouvrez un projet dans Phoenix ou choisissez une autre IA.`,
  kaydedilir: "Enregistré dans le vault",
  kaydedilmez: "Pas enregistré dans le vault",
  baslamadi: "Le chat n’a pas pu démarrer. Vérifiez dans Phoenix que l’IA est prête.",
  gitmedi: "Le message n’est pas parti. Réessayez ou ouvrez-le dans le chat.",
  bilgisayarAcik: "Peut utiliser l’ordinateur",
  bilgisayarKapali: "Ne peut pas utiliser l’ordinateur",
  bilgisayarOlmadi:
    "Le changement n’a pas été pris. Phoenix en donne la raison dans Réglages, Sécurité.",
  ayar: {
    ad: "Demander sur l’îlot",
    aciklama:
      "Dans n’importe quel programme, appuyez brièvement sur ces touches pour écrire ou maintenez-les pour parler ; en les relâchant vous envoyez, et la réponse s’affiche sur l’îlot. Le micro n’est ouvert que pendant l’appui. Le chat reste dans Phoenix et votre écran n’est pas envoyé.",
    baskasinda: "Un autre programme utilise ces touches. Choisissez-en d’autres.",
    yok: "Ne fonctionne pas encore sur ce système.",
    adaKapali: "Ne fonctionne pas quand l’îlot est désactivé.",
    tuslar: {
      kapali: "Désactivé",
      ctrl_shift: "Ctrl + Maj + Espace",
      alt: "Alt + Espace",
      ctrl_alt: "Ctrl + Alt + Espace",
    },
  },
};

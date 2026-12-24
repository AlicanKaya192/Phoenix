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
    `${ajan} ne peut pas travailler sans projet : rien ne permet de le garder dans un dossier. Ouvre un projet dans Phoenix ou choisis une autre IA.`,
  kaydedilir: "Enregistré dans le vault",
  kaydedilmez: "Pas enregistré dans le vault",
  baslamadi: "Le chat n’a pas pu démarrer. Vérifie dans Phoenix que l’IA est prête.",
  gitmedi: "Le message n’est pas parti. Réessaie ou ouvre-le dans le chat.",
  bilgisayarAcik: "Peut utiliser l’ordinateur",
  bilgisayarKapali: "Ne peut pas utiliser l’ordinateur",
  bilgisayarOlmadi:
    "Le changement n’a pas été pris. Phoenix en donne la raison dans Réglages, Sécurité.",
  ayar: {
    ad: "Demander sur l’îlot",
    aciklama:
      "Appuie sur ces touches dans n’importe quel programme pour demander ; la réponse s’affiche sur l’îlot. Le chat reste dans Phoenix et ton écran n’est pas envoyé.",
    baskasinda: "Un autre programme utilise ces touches. Choisis-en d’autres.",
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

import type { BilgisayarMetinleri } from "./tr";

export const fr: BilgisayarMetinleri = {
  baslik: "Utiliser l’ordinateur",
  ayar: "Laisser les agents travailler dans d’autres programmes",
  aciklama:
    "Claude, Codex et Gemini voient la fenêtre d’un programme que vous autorisez, y cliquent et y écrivent. Dans les discussions ouvertes, cela commence au prochain message ; avec Codex, seulement dans les nouvelles.",
  kipler: {
    off: "Désactivé",
    ask_every_action: "Demander à chaque action",
    ask_risky_only: "Demander seulement en cas de risque",
  },
  sinirlar: [
    "Le programme est demandé dans chaque discussion.",
    "Phoenix, les terminaux, les réglages du système et les gestionnaires de mots de passe restent fermés tant que vous ne les ouvrez pas ci-dessous.",
    "Un agent ne peut pas écrire dans un champ de mot de passe tant que vous ne l’autorisez pas ci-dessous. Il ne voit pas non plus ce qui s’y trouve : il est masqué sur l’image. Phoenix reconnaît le champ à ce que le programme en dit.",
    "Les boutons qui semblent envoyer, supprimer ou acheter sont d’abord demandés. Phoenix reconnaît un bouton au nom donné par le programme ; un nom trompeur passe inaperçu.",
    "L’image de la fenêtre est envoyée au modèle de l’agent ; son programme peut la garder dans ses propres traces.",
    "Ctrl+Alt+Échap les ferme tous aussitôt, quel que soit le programme où vous êtes.",
  ],
  acik: (ajan) => `${ajan} peut travailler dans d’autres programmes`,
  gosterir: (ajan) => `${ajan} peut vous montrer à l’écran, sans agir`,
  kapat: "Arrêter",
  kart: {
    guide: (ajan, uygulama) => `${ajan} veut vous guider dans ${uygulama}`,
    open: (ajan, uygulama) => `${ajan} veut utiliser ${uygulama}`,
    click: (ajan, uygulama) => `${ajan} veut cliquer dans ${uygulama}`,
    drag: (ajan, uygulama) => `${ajan} veut faire glisser ou dessiner dans ${uygulama}`,
    type: (ajan, uygulama) => `${ajan} veut écrire dans ${uygulama}`,
    press: (ajan, uygulama) => `${ajan} veut appuyer sur des touches dans ${uygulama}`,
  },
  riskli: "Peut être risqué",
  rehberNotu:
    "Si vous acceptez, cette discussion verra la fenêtre et placera des repères sur votre écran. Elle ne pourra ni cliquer ni écrire.",
  acmaNotu:
    "Si vous acceptez, cette discussion verra la fenêtre de ce programme avec tout ce qui s’y affiche. Vous pouvez arrêter à tout moment.",
  yazilacak: "Ce qui sera écrit",
  programinAdi: "Nom donné par le programme :",
  adYok: "Le programme ne donne pas de nom à cet endroit.",
  adimlar: {
    guide: "a proposé de guider",
    point: "a montré",
    apps: "a regardé les programmes",
    open: "a demandé un programme",
    look: "a regardé la fenêtre",
    click: "a cliqué",
    drag: "a fait glisser",
    type: "a écrit",
    press: "a appuyé sur des touches",
    scroll: "a fait défiler",
  },
};

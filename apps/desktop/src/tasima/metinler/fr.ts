import { kisaSayi } from "../../ortak/sayi";
import type { TasimaMetinleri } from "./tr";

export const fr: TasimaMetinleri = {
  ayar: "Déplacer une discussion vers un autre fournisseur",
  ayarAciklama:
    "Si l’option est activée, vous pouvez déplacer une discussion de Claude vers Codex et inversement. Vous voyez toujours le texte avant.",
  acBasligi: "Activer le déplacement des discussions",
  uyari: "L’historique choisi est envoyé au service d’un autre fournisseur.",
  koruma: "Protection",
  korumaOnay: "Rien n’est envoyé tant que vous n’avez pas vu et accepté le texte",
  korumaSir: "Ce qui ressemble à une clé ou à un mot de passe est d’abord masqué",
  korumaIz: "Le raisonnement et les résultats des outils ne partent jamais",
  ac: "Activer",
  iptal: "Annuler",
  kapat: "Fermer",
  baslik: (ad) => `Déplacer la discussion vers ${ad}`,
  kapaliGelir: "Cette fonction est désactivée par défaut dans les paramètres",
  hazirlaniyor: "Préparation du texte…",
  gidecekler: "Ce qui part",
  tamMetin: "Le texte complet qui part",
  sen: "Vous",
  mesajDaha: (sayi) => (sayi === 1 ? "1 autre message" : `${sayi} autres messages`),
  tamaminiGoster: "Tout afficher",
  dahaAz: "Afficher moins",
  toplam: (mesaj, token) =>
    `${mesaj} ${mesaj === 1 ? "message" : "messages"} · environ ${kisaSayi(token)} jetons`,
  sirTaramasi: "Recherche de secrets",
  maskelendi: (satir) =>
    `${satir} ${satir === 1 ? "ligne masquée" : "lignes masquées"} : texte en forme de clé`,
  sirYok: "aucune ligne à masquer",
  uzunSohbet: "Longue discussion",
  disaridaKalan: (sayi) =>
    sayi === 1
      ? "le message le plus ancien ne part pas"
      : `les ${sayi} messages les plus anciens ne partent pas`,
  kisaltilan: (sayi) =>
    sayi === 1
      ? "seul le début d’un long message part"
      : `seul le début de ${sayi} longs messages part`,
  tasinmayanlar:
    "Le raisonnement et l’état des outils ne sont pas déplacés ; une ligne dit quel outil a travaillé sur quoi.",
  tasi: "Déplacer",
  tasiniyor: "Déplacement…",
  degisti:
    "La discussion a changé entre-temps, rien n’a été envoyé. Le texte est à jour ; relisez-le.",
  hazirlanamadi: "Le texte n’a pas pu être préparé. Rien n’a été envoyé.",
  baslatilamadi: (ad) => `${ad} n’a pas pu démarrer. Rien n’a été envoyé.`,
  gelen: (ad) => `Discussion déplacée depuis ${ad}`,
  araclar: (ad) => `${ad} · outils`,
  eskisiDuruyor: "L’ancienne discussion reste telle quelle ; ceci en est la copie déplacée.",
};

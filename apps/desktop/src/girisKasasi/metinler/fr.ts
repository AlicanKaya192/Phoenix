import type { KasaMetinleri } from "./tr";

export const fr: KasaMetinleri = {
  baslik: "Coffre de remplissage automatique",
  aciklama:
    "L'agent remplit les formulaires de connexion dans son propre navigateur une fois que vous acceptez. Il ne voit ni votre nom d'utilisateur ni votre mot de passe.",
  tarayiciKapali:
    "Le navigateur des agents est désactivé. Le coffre ne fonctionne que lorsqu'il est activé.",
  kayitlar: "Identifiants",
  kayitYok: "Aucun identifiant pour l'instant.",
  kapaliyken: "Impossible d'ajouter un identifiant quand le coffre est désactivé.",
  kayitEkle: "Ajouter un identifiant",
  ad: "Nom de l'identifiant",
  adNotu: "L'agent voit ce nom.",
  site: "Site",
  kullanici: "Nom d'utilisateur",
  parola: "Mot de passe",
  kullaniciAdi: "nom d'utilisateur",
  parolasi: "mot de passe",
  kaydet: "Enregistrer",
  vazgec: "Annuler",
  kaldir: "Retirer",
  yerelNot:
    "L'agent a pu écrire lui-même un site de cet ordinateur. N'y utilisez pas un mot de passe que vous utilisez ailleurs.",
  sonDoldurmalar: "Derniers remplissages",
  yersiz: "adresse inconnue",
  korumalar: "Protections",
  okunamadi: "Le coffre n'a pas pu être lu",
  degismedi: "Le coffre n'a pas changé",
  kaydiKaldir: (ad: string) => `${ad} : retirer`,
  silme: {
    baslik: "Retirer l'identifiant",
    metin: (ad: string) =>
      `Le nom d'utilisateur et le mot de passe de ${ad} sont supprimés de cet ordinateur. C'est définitif.`,
  },
  sonuclar: {
    filled: "rempli, vous avez accepté",
    no_login: "non rempli : aucun identifiant pour ce site",
    sent_elsewhere: "non rempli : le formulaire est envoyé à un autre site",
  },
  koruma: [
    {
      ad: "Les valeurs restent dans le coffre de mots de passe de cet ordinateur",
      aciklama: "Elles ne sont pas écrites dans les fichiers ni les sauvegardes de Phoenix.",
    },
    {
      ad: "L'agent ne voit pas les valeurs",
      aciklama:
        "Elles sont masquées dans le texte de la page, l'historique du chat et les captures d'écran.",
    },
    { ad: "On vous demande à chaque fois", aciklama: "Votre accord ne vaut que pour cette fois." },
    {
      ad: "Jamais rempli sur un autre site",
      aciklama:
        "Rien n'est rempli si la page, ou l'adresse où le formulaire est envoyé, n'est pas le site enregistré.",
    },
  ],
  uyari: {
    baslik: "Activer le coffre de remplissage automatique",
    risk: "L'agent ne voit pas les valeurs, mais le site rempli les reçoit. Un nom de site mal écrit donne votre mot de passe à ce site.",
    ac: "Activer",
  },
  redler: {
    off: "Activez d'abord le coffre.",
    bad_name: "Donnez à l'identifiant un nom de 60 lettres au plus.",
    same_name: "Ce site a déjà un identifiant de ce nom.",
    bad_place: "Saisissez un nom de site, par exemple exemple.fr ou localhost:5173.",
    no_value: "Saisissez un nom d'utilisateur ou un mot de passe.",
    bad_value:
      "Cette valeur est trop longue ou contient un caractère impossible à saisir dans un formulaire.",
    too_many: "Le coffre est plein. Retirez d'abord un identifiant.",
    vault_failed: "Le coffre de mots de passe de cet ordinateur n'a pas répondu. Réessayez.",
  },
  kart: {
    kayit: "Identifiant",
    sayfa: "Page",
    gonderim: "Envoyé à",
    alanlar: "Champs",
    eslesiyor: "correspond",
    sayfaninKendisi: "la page l'envoie elle-même",
    not: "L'agent ne voit pas les valeurs. Le formulaire est seulement rempli, pas envoyé.",
  },
};

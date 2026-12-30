import type { BitisMetinleri } from "./tr";

export const fr: BitisMetinleri = {
  baslik: "Avis de fin",
  ayar: "Prévenir une adresse quand une exécution se termine",
  aciklama:
    "Après chaque exécution, un petit message part vers l’adresse que vous donnez, pour votre propre service de notifications ou de domotique.",
  adresYok: "Enregistrez d’abord une adresse.",
  adres: "Adresse",
  adresAciklama: "Où va le message. Uniquement https.",
  yer: "https://exemple.example/phoenix",
  kaydet: "Enregistrer",
  degistir: "Modifier",
  vazgec: "Annuler",
  kaldir: "Retirer",
  gonderilen: "Ce qui est envoyé",
  not: "Rien de ce qui a été écrit n’est envoyé. Les redirections ne sont pas suivies et les adresses du réseau interne sont refusées. L’adresse est conservée dans le trousseau du système et n’est plus affichée.",
  dene: "Envoyer un essai",
  degismedi: "L’avis de fin n’a pas changé",
  okunamadi: "L’avis de fin n’a pas pu être lu",
  politika: "La politique désactive l’avis de fin.",
  sonuclar: {
    delivered: "bien arrivé",
    redirected: "le serveur a renvoyé vers une autre adresse, qui n’a pas été suivie",
    not_found: "adresse introuvable",
    inner_network: "l’adresse mène au réseau interne ; rien n’a été envoyé",
    unreachable: "aucune réponse",
    address_lost: "l’adresse n’a pas pu être lue dans le trousseau ; enregistrez-la de nouveau",
  },
  kabulEdilmedi: (kod) => `le serveur ne l’a pas accepté (HTTP ${kod})`,
  son: (sonuc, zaman) => `Dernier message : ${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "Le fichier de politique de cet ordinateur ne l’autorise pas.",
    vault_failed: "Le trousseau du système d’exploitation n’a pas répondu.",
    no_address: "Enregistrez d’abord une adresse.",
    not_https: "L’adresse doit commencer par https://.",
    not_understood: "Ce n’est pas une adresse web, ou elle contient un caractère non autorisé.",
    inner_network:
      "Cette adresse appartient au réseau interne ou à cet ordinateur. Seules les adresses d’Internet sont acceptées.",
  },
};

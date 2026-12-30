import type { TaslakMetinleri } from "./tr";

export const fr: TaslakMetinleri = {
  baslik: "Brouillon de réglages",
  uygulanamaz: "Ce brouillon ne peut pas être appliqué",
  hal: {
    acik: "non appliqué",
    eskidi: "remplacé par un plus récent",
    saved: "enregistré",
    dismissed: "annulé",
    undone: "rétabli",
  },
  fark: "modification",
  zatenBoyle: "déjà ainsi",
  uymuyor: "valeur impossible",
  listeninDisinda: "hors de la liste",
  degistirmez: "non modifiable par brouillon",
  izinlerKapali:
    "Un brouillon ne peut pas modifier les réglages de sécurité et d’autorisation ; vous les modifiez vous-même dans les Réglages.",
  digerleriKapali:
    "Un brouillon ne peut modifier que l’apparence ; vous modifiez le reste vous-même dans les Réglages.",
  listeDisi:
    "Un brouillon ne peut modifier que les réglages d’apparence de sa liste. Les cartes d’autorisation, les avertissements, les hooks, MCP, les tâches régulières et la politique n’en font pas partie.",
  degerUymuyor: "La valeur proposée dépasse les limites de ce réglage.",
  degismez: "Aucun réglage ne change tant que vous n’avez pas enregistré.",
  geriAlinca: "Rétablir ramène les réglages à leur état d’avant ce brouillon.",
  geriAl: "Rétablir",
  kapat: "Fermer",
  olmadi:
    "Échec : le brouillon a peut-être changé ou été fermé entre-temps. Aucun réglage n’a changé.",
  alanlar: {
    permission_cards: "Cartes d’autorisation",
    policy_file: "Fichier de politique",
    hooks: "Hook",
    mcp_servers: "Serveurs MCP",
    routines: "Tâche régulière",
    vault: "Coffre",
    accounts: "Comptes",
    sounds: "Sons",
    language: "Langue",
  },
};

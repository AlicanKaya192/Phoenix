import type { TaslakMetinleri } from "./tr";

export const en: TaslakMetinleri = {
  baslik: "Settings draft",
  uygulanamaz: "This draft cannot be applied",
  hal: {
    acik: "not applied",
    eskidi: "replaced by a newer one",
    saved: "saved",
    dismissed: "cancelled",
    undone: "undone",
  },
  fark: "change",
  zatenBoyle: "already so",
  uymuyor: "not a possible value",
  listeninDisinda: "not on the list",
  degistirmez: "not changed by drafts",
  izinlerKapali:
    "A draft cannot change security and permission settings; you change those yourself in Settings.",
  digerleriKapali:
    "A draft can only change how Phoenix looks; you change the others yourself in Settings.",
  listeDisi:
    "A draft can only change the appearance settings on its list. Permission cards, warnings, hooks, MCP, routines and the policy are not on it.",
  degerUymuyor: "The suggested value is outside the limits of this setting.",
  degismez: "No setting changes until you press Save.",
  geriAlinca: "Undoing brings the settings back to what they were before this draft.",
  geriAl: "Undo",
  kapat: "Close",
  olmadi: "That did not work: the draft may have changed or been closed. No setting has changed.",
  alanlar: {
    permission_cards: "Permission cards",
    policy_file: "Policy file",
    hooks: "Hook",
    mcp_servers: "MCP servers",
    routines: "Routine",
    vault: "Vault",
    accounts: "Accounts",
    sounds: "Sounds",
    language: "Language",
  },
};

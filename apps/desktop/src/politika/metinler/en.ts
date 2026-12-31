import type { PolitikaMetinleri } from "./tr";

export const en: PolitikaMetinleri = {
  etkin: "A policy file is in effect",
  etkinAciklama: "Locked settings cannot be loosened from the window, by an agent or from a phone.",
  okunamadi: "The policy file could not be read",
  okunamadiAciklama:
    "Phoenix opened with the strictest defaults. These settings stay locked until the file is fixed.",
  yenidenOku: "Read again",
  satir: (sayi) => `line ${sayi}`,
  sorunlar: {
    place_unknown: "the system did not say where the file belongs",
    not_a_file: "there is a folder or a link here, not a file",
    too_large: "the file is too large",
    unreadable: "the system did not let the file be read",
    not_text: "the file is not UTF-8 text",
    syntax: "the JSON is not written correctly",
    version_unknown: "the version number is missing or not known",
    key_unknown: "a key that is not known",
    key_repeated: "the same key is written twice",
    value_unknown: "a value that is not known",
  },

  enSiki: "The strictest default.",
  enYuksekMod: (ad) => `The policy goes no further than "${ad}".`,
  enCok: (ad) => `The policy allows "${ad}" at most.`,
  izinVermez: (ad) => `The policy does not allow "${ad}".`,
  yalnizBunlar: "The policy allows only these providers.",
  hicbiri: "The policy allows no provider.",
  kapatir: {
    mcp: "The policy turns MCP servers off.",
    tasima: "The policy lets no other agent go on with a chat.",
    vault: "The policy closes the vault to agents.",
    kayit: "The policy turns keeping permissions off.",
    yerel: "The policy does not allow local models.",
    uzak: "The policy turns remote access off.",
    tetikleyici: "The policy turns triggers off.",
    rutin: "The policy turns routines off.",
    eklenti: "The policy turns plugins off.",
    bilgisayar: "The policy turns using the computer off.",
  },
  izinVerir: "The policy allows it.",
  izinVerirMcp: "The policy allows them; only approved servers run.",

  izinliSaglayicilar: "Allowed providers",
  yuzeyler: "What the policy covers",
  uzakErisim: "Remote access",
  rutinler: "Routines",
  sohbetTasima: "Going on with another agent",
  vaultAjanlara: "Opening the vault to agents",
  not: "Only whoever edits the file can change the policy. Phoenix does not write to it and refuses the agents' calls that name it.",

  ajanDurumu: "not allowed by the policy",
  ajanBaslik: (urun) => `${urun} cannot be used`,
  ajanAciklama: "This computer's policy file does not allow this provider.",
  reddedildi: "This computer's policy file does not allow this.",

  denetim: {
    yok: "There is no policy file",
    yokAyrinti: "only you decide the settings",
    etkinAyrinti: "it limits how far the settings go",
    bozukAyrinti: "the strictest defaults hold",
    korunuyor: "This account cannot change the policy file",
    korunmuyor: "This account can change the policy file",
    korunmuyorAyrinti:
      "agents run as this account too; Phoenix cannot see a hidden path, so what really protects the file is the operating system's permission",
    bakilamadi: "The operating system's permission on the policy file could not be looked at",
  },
};

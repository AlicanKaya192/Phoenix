import type { GuvenlikMetinleri } from "./tr";

function adet(sayi: number, tekil: string): string {
  return `${sayi} ${tekil}${sayi === 1 ? "" : "s"}`;
}

export const en: GuvenlikMetinleri = {
  kapalilar: {
    baslik: "Closed to agents",
    aciklama:
      "These are closed to begin with. Once you open one, the agent still asks you every time.",
    soru: "Open this to agents?",
    ac: "Open",
    acikDurumu: "open to agents",
    turler: {
      terminals: {
        ad: "Terminals",
        acarsa: "The agent can run commands there without your command rules holding it back.",
      },
      file_explorer: {
        ad: "File Explorer",
        acarsa: "The agent can open, move and delete any file on your computer from there.",
      },
      system_settings: {
        ad: "System settings",
        acarsa:
          "The agent can change Windows settings, the registry and Task Manager, and see what Windows asks you.",
      },
      password_managers: {
        ad: "Password managers",
        acarsa: "The agent can read passwords that are on the screen.",
      },
      other_agents: {
        ad: "Other AI apps",
        acarsa: "The agent can give an agent there permission in your place.",
      },
      phoenix: {
        ad: "Phoenix itself",
        acarsa:
          "The agent can approve its own permission cards and damage Phoenix's settings and chat records.",
      },
      sign_in_files: {
        ad: "Sign-in files of the agents",
        acarsa: "The agent can read the sign-in details of your Claude, Codex and Gemini accounts.",
      },
      password_fields: {
        ad: "Password boxes",
        acarsa:
          "The agent can type into password boxes of other programs. What it types shows in the chat record.",
      },
      system_keys: {
        ad: "System shortcuts",
        acarsa:
          "The agent can switch to a program you didn't allow with Alt+Tab or Ctrl+Shift+Esc.",
      },
    },
  },
  yineDeSor: "Ask all the same",
  sirDosyasi: "Before files of keys and passwords are read",
  sirDosyasiAciklama:
    "Files such as .env, .npmrc and *.pem. When this is off, agents read them without asking and what is in them goes to the model.",
  sesleZarar: "Before deleting, paying or sending what you asked for aloud",
  sesleZararAciklama:
    "When this is off, what you ask for aloud is done on this computer without a question, even if it cannot be undone.",
  sesleArama: "Web searches in a spoken chat",
  sesleAramaAciklama:
    "Phoenix itself does not ask about them. When this is off, a hook you added to the agent's program does not ask either.",
  kayitliIzinler: "Saved permissions",
  kapaliGelir: "Saved permissions · off by default",
  kaydetmeyeIzinVer: "Allow saving a rule from the permission card",
  kaydetmeyeIzinVerAciklama: "Saved rules run matching commands without asking.",
  kayitliIzin: (sayi) => adet(sayi, "saved permission"),
  ornekNotu: "example: with the switch on",
  uygulanmiyor: "switch is off: not applied now",
  kalip: "Pattern",
  arac: "Tool",
  proje: "Project",
  sure: "Time left",
  kabuk: "Shell",
  saatKaldi: (saat) => `${saat} h left`,
  dakikaKaldi: (dakika) => `${dakika} min left`,
  kaldir: "Remove",
  izniKaldir: (kalip) => `Remove: ${kalip}`,
  kayitNotu:
    "A saved permission is limited to its project, tool and input pattern, and it runs out. It never gets past destructive commands or deny rules.",
  kayitlarOkunamadi: "Could not read the saved permissions",
  izinKaldirilamadi: "Could not remove the permission",

  guvenlikDenetimi: "Security check",
  henuzDenetlenmedi: "Not checked yet",
  sonDenetim: (zaman) => `Last check: ${zaman}`,
  simdiDenetle: "Check now",
  denetlenemedi: "Could not check",
  madde: (sayi) => adet(sayi, "item"),
  uyari: (sayi) => adet(sayi, "warning"),
  ayarGevsetildi: (sayi) => `${adet(sayi, "setting")} loosened`,
  yalnizBuBilgisayar: "The core listens on 127.0.0.1 only",
  baskalariErisebilir: "The core listens on an address other computers can reach",
  kayitSifreli: "The record is encrypted",
  kayitSifresiz: "The record is not encrypted",
  kayitBakilamadi: "Could not look at whether the record is encrypted",
  klasorKapali: "The folder of rules and records is closed to agents",
  klasorKapaliAyrinti: "calls that name the folder are refused",
  klasorAcik: "The folder of rules and records is open to agents",
  acik: "on",
  kapali: "off",
  yeniKurulumdaki: "as in a new installation",
  dahaSiki: "stricter than a new installation",
  gevsetildi: "loosened",
  baziIslemlerSorulmaz: "some actions run without asking",
  hicbirIslemSorulmaz: "no action is asked about",
  gecerliIzin: (sayi) => adet(sayi, "valid permission"),
  uygulanmayanIzin: (sayi) => `${sayi} saved, not applied`,
  yedekAnahtari: "Key to the backups",
  anahtarAktarilmadi: "never exported",
  anahtarAktarildi: (zaman) => `exported: ${zaman}`,
  ayaraGit: "Go to setting",
  denetimNotu:
    "The check only reads; its result stays on this screen. A setting counts as loosened when it asks less than a new installation does.",

  tanilamaPaketi: "Diagnostic package",
  tanilamaAciklama:
    "Creates a file for reporting a problem. It is not uploaded anywhere; look through it before you share it.",
  paketiOlustur: "Create package",
  sonBirSaat: "Events of the last hour · only type, time, tool name, decision and error flag",
  surumVeAyarlar: "Versions and a summary of the settings",
  paketteYok: "Your messages, commands, file paths and file contents: not in the package",
  paketKaydedildi: "Package saved.",
  paketKaydedilemedi: "Could not save the package",
};

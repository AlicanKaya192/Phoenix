import type { GuvenlikMetinleri } from "./tr";

function adet(sayi: number, tekil: string): string {
  return `${sayi} ${tekil}${sayi === 1 ? "" : "s"}`;
}

export const en: GuvenlikMetinleri = {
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

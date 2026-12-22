import type { SesMetinleri } from "./tr";

export const en: SesMetinleri = {
  grup: "Notification sounds",
  durum: { acik: "on", kapali: "off" },
  aciklama: "While sounds are off, nothing makes a sound.",
  secenekler: "Sound options",
  olaylar: {
    onay: "Waiting for approval",
    bitti: "Done",
    hata: "Error",
    mesaj: "Message between agents",
  },
  sesler: {
    "kisa-can": "Short bell",
    yumusak: "Soft",
    "iki-vurus": "Two knocks",
    yok: "None",
  },
  dinle: (olay) => `Listen: ${olay}`,
  ozelZil: "Your own sound",
  ozelZilAciklama:
    "Only a sound file you pick on this computer. Addresses and downloads are not accepted.",
  dosyaSec: "Choose a file",
  duzey: "Volume",
  sorunlar: {
    missing: "The file you chose is no longer there.",
    unreadable: "The file is damaged or cannot be read.",
    too_large: "The file is too large; 2 MB is the most.",
    unsupported: "Only WAV and MP3 files are played.",
    failed: "Phoenix could not reach the file.",
  },
  hazirDonuldu: "A built-in sound is played instead.",
};

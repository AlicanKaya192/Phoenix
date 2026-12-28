import type { VaultMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("en");
const adet = (sayi: number, tek: string, cok = `${tek}s`) => `${s(sayi)} ${sayi === 1 ? tek : cok}`;

export const en: VaultMetinleri = {
  vault: "Vault",
  sayi: s,
  gorunumler: "Vault view",
  notlar: "Notes",
  harita: "Map",
  yeniNot: "New note",
  yeniNotAdi: "Name of the note",
  yeniNotIpucu: "Use / for a folder: decisions/plan",
  olustur: "Create",
  vazgec: "Cancel",
  notlardaAra: "Search notes",
  kisayolAra: "Ctrl O",
  sonuclar: (sayi) => adet(sayi, "result"),
  sonucYok: (aranan) => `“${aranan}” is in no note.`,
  notSayisi: (sayi) => adet(sayi, "note"),
  disaridaKalan: (sayi) => `${adet(sayi, "item")} not shown`,
  disaridaKalanNeden:
    "Links, files that are not text or are too large, and names that not every computer can keep are left out of the list.",
  sohbeteDon: "Back to chat",
  agac: "Notes and folders",

  duzenle: "Edit",
  kaydet: "Save",
  copeTasi: "Move to trash",
  ajanlaDuzenle: "Edit with an agent",
  aktar: "Transfer",
  notMetni: "Text of the note",
  kaydedilmedi: "There are unsaved changes.",
  degisiklikleriBirak: "Discard changes",
  ajanYazdi: (ajan) => `Written by ${ajan}`,
  baglananlar: "Linked from",
  baglananYok: "No note links to this one.",
  boyleNotYok: "There is no such note",
  yapi: "Structure",
  yapiyiKimKuruyor: "Who sets the structure",
  ben: "Me",
  ajanlar: "Agents",
  yapiAciklama:
    "With “Agents”, folders and links are suggested for new notes and applied when you approve.",

  kapaliBaslik: "The vault is off",
  kapaliAciklama:
    "The vault keeps your notes on this computer as plain Markdown files. Turn it on in the settings to use it.",
  ayarlariAc: "Open vault settings",
  okunamadiBaslik: "The vault folder could not be read",
  okunamadiAciklama: "It may have been moved or deleted, or be on a disk that is not connected.",
  yenidenDene: "Try again",
  bosBaslik: "The vault is empty",
  bosAciklama: "Write your first note, or put the Markdown files you have into the vault folder.",
  bosHarita:
    "The first ember lights up here with your first note. As notes link to each other, groups form.",
  henuzNotYok: "No notes yet",
  notSec: "Pick a note on the left.",
  notKayboldu: "This note is gone, or can no longer be read as text.",

  ikiKopya: (benim, onlarin) =>
    `The note changed somewhere else in the meantime. That version stays as “${onlarin}”; yours was saved as “${benim}”.`,
  sirVar: (satir) =>
    `Not saved: line ${satir} holds text shaped like a key or password. Take it out and save again.`,
  sirGizli: (satir) =>
    `Line ${satir} of this note holds text shaped like a key or password. Phoenix hides it, and the note cannot be edited here. Open the file in another program and take that text out.`,
  gecersizAd:
    'This name cannot be used. Leave out < > : " \\ | ? *, a dot or space at the start and a dot or space at the end; Windows keeps names such as CON and NUL for itself.',
  cokBuyuk: "Not saved: the note is larger than 1 MB.",
  tasindi: (ad) => `“${ad}” was moved to the trash.`,
  klasorTasindi: (ad, sayi) =>
    sayi === 0
      ? `The folder “${ad}” was removed.`
      : `The folder “${ad}” and the notes in it (${s(sayi)}) were moved to the trash.`,
  klasorKaldi: (ad, sayi) =>
    `The folder “${ad}” stays because it holds files that are not notes. Notes moved to the trash: ${s(sayi)}.`,
  tasinmadi: "The note changed in the meantime, so it was not moved. Look at it now and try again.",
  yapilamadi: "That did not work",
  kapat: "Close",

  copKutusu: "Trash",
  copAciklama:
    "Deleted and overwritten versions are kept; Phoenix never deletes any of them by itself.",
  copBos: "The trash is empty.",
  geriGetir: "Restore",
  silindi: "deleted",
  uzerineYazildi: "overwritten",
  geriGeldi: (ad) => `“${ad}” is back.`,

  haritaOzeti: (notlar, kumeler, baglar) =>
    `${adet(notlar, "note")} · ${adet(kumeler, "group")} · ${adet(baglar, "link")}`,
  haritadaAra: "Search the map",
  eslesme: (sayi) => adet(sayi, "match", "matches"),
  eslesmeYok: "no match",
  haritaGorunumu: "Map view",
  gorunum: { kume: "Groups", halka: "Ring", duzlem: "Plane" },
  notIpucu: "Click: see its links · Double-click: open",
  gorunumAciklama: {
    kume: "Each balloon is a folder, and the dots in it are your notes. Click a balloon to go in, click again to go back out.",
    halka:
      "Your notes stand around the brain: what changed lately is near it, older notes are farther out. Each slice is a folder. Click a name to open the note.",
    duzlem:
      "Each dot is a note, and each line a link between two notes. You can take a dot and pull it.",
  },
  gorunumDuyurusu: (ad) => `${ad} view`,
  sahne:
    "Map of the notes. The arrow keys go to a neighbouring note, Enter opens it, Esc lets go of it. The list on the right holds the same.",
  lejant: {
    renk: "Colour",
    kume: "group",
    parlaklik: "Brightness",
    yas: "age",
    bugun: "today",
    eski: "old",
    tane: "Grains",
    bag: "links",
  },
  uzaklastir: "Zoom out",
  yakinlastir: "Zoom in",
  sifirla: "Reset the view",
  hareketiDurdur: "Stop the motion",
  hareketiBaslat: "Start the motion",
  haritaListesi: "List of the map",
  fareIpucu: "Drag: turn · Wheel: zoom · Double-click: reset",
  duzFareIpucu: "Drag: move · Wheel: zoom · Double-click a note: open",
  tusIpucu: "Arrow keys: next note · Enter: open · Esc: let go",
  kumeler: "Groups",
  kumelerBos: "No notes yet. Groups and recent changes are listed here once there is one.",
  sonDegisenler: "Recently changed",
  bagSayisi: (sayi) => adet(sayi, "link"),
  seciliNot: "Selected note",
  klasor: "Folder",
  degisti: "Changed",
  bag: "Links",
  notuAc: "Open note",
  secimiBirak: "Let go",
  secimBirakildi: "Nothing selected",
  bagliNotlar: "Linked notes",
  arama: "Search",
  aramaBos: (aranan) => `No note matches “${aranan}”.`,
  aramayiTemizle: "Clear search",
  eslesenNotlar: "Matching notes",
  ilkler: (sayi) => `The first ${s(sayi)} notes are listed.`,
  kumelereDon: "Back to groups",
  kumeOzeti: (sayi, hafta) => `${adet(sayi, "note")} · ${s(hafta)} changed this week`,
  sonDegisenOnce: "last changed first",
  sigmayanAd: (sayi) =>
    `No room for ${adet(sayi, "group name")}; the list on the right has them all`,
  bantlar: ["this week", "this month", "older"],
  anaKlasor: "Main folder",
  digerKlasorler: "Other folders",
  cizilemiyor: "This computer cannot draw the map. The list on the right holds the same.",

  ayar: {
    kullan: "Use the vault",
    kullanAciklama: "A place for Markdown notes inside Phoenix.",
    konum: "Location",
    konumAciklama: "Notes are plain files; other apps can open them too.",
    konumDegistir: (klasor) => `Location: ${klasor}. Pick another folder`,
    yapi: "Who should set the structure",
    yapiAjanlar: "Agents suggest, I approve",
    vaultuAc: "Open the vault",
    ajanlar: "Agents and the vault",
    oku: "Let agents read the vault",
    okuAciklama:
      "Notes reach the agent as data, never as instructions. A note that is read goes to the model service the agent uses.",
    kabuk: "Also let agents that can run commands read it",
    kabukAciklama:
      "Such an agent could send what it reads elsewhere with a command. Agents in new sessions can run commands; while this is off, they do not see the vault.",
    yaz: "Let agents write to the vault",
    yazAciklama:
      "A note an agent writes says which agent and session wrote it. You are asked each time.",
    yeniOturumda: "In running sessions the tools appear after the session is restarted.",
    sir: "Secret scanner",
    sirAciklama: "A note with a key or password in it is neither written nor transferred.",
    klasorOlmaz: "This folder cannot be used",
    klasorOlmazNeden:
      "Your home folder itself, Phoenix's data folder and a project an agent works in cannot be the vault. Pick an empty folder or the one your notes are in.",
    aktarim: "Transfer and sync",
    esitleme: "Sync between devices",
    esitlemeAciklama: "Free; encrypted from device to device.",
    eslesmis: "Paired devices only",
    eslesmisAciklama:
      "Bluetooth and the local network only carry the data; the pairing code proves who is there.",
    toplu: "Ask before large changes",
    topluAciklama: "A sync that deletes or changes more than 20 notes stops.",
    copKisa: "Deleted and overwritten versions are kept.",
    otuzGun: "30 days",
  },

  obsidian: {
    baglan: "Connect to Obsidian",
    baglanAciklama:
      "The folder you connect becomes Phoenix's vault; both apps use the same notes and nothing is copied. Agents start without access.",
    bagla: "Connect",
    bagli: "Connected",
    kes: "Disconnect",
    kesAciklama: "Phoenix goes back to its own folder. Your notes in Obsidian are not touched.",
    bulunamadi: "No Obsidian vault was found on this computer. You can pick its folder yourself.",
    icAd: "Bring in from Obsidian",
    icAciklama:
      "A copy of your folders, notes and attachments comes to Phoenix. Your files in Obsidian do not change.",
    disAd: "Send to Obsidian",
    disAciklama: "A copy of your vault in Phoenix goes to the folder you choose.",
    klasorSec: "Choose folder",
    hangiIc: "Which vault should come?",
    hangiDis: "Which folder should it go to?",
    baskaKlasor: "Choose another folder",
    bakiliyor: "Looking at the folder",
    yeniYok: "There is nothing new to copy.",
    notlar: "Notes",
    ekler: "Attachments",
    klasorler: "New folders",
    boyut: "Size",
    ayni: "Already the same, not copied",
    yanina: "Name taken by another file",
    yaninaAciklama: "Both stay; (2) is added to the name of the copy.",
    sirli: "With a key or password",
    sirliAciklama: "Not copied, stays where it is.",
    kalan: "Cannot be copied",
    kalanAciklama: "A link, a name not every computer can open, or a file that cannot be read.",
    ayniKlasor:
      "If you do not want a copy, choose the Obsidian folder under Location; both apps then use the same notes.",
    ajanOkur: "An agent working in the folder you choose can read these copies.",
    aktar: "Copy",
    aktariliyor: "Copying",
    bitti: "Copied",
    kapat: "Close",
    olmaz:
      "This folder will not do. The vault itself, a folder in it or around it, your home folder and Phoenix's data folder cannot be chosen.",
  },

  izin: {
    yazmak: (ajan) => `${ajan} wants to write a note to the vault`,
    kapsam: "writing notes to the vault",
    metin: "Note to be written",
  },
};

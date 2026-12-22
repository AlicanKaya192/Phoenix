import type { CamMetinleri } from "./tr";

export const en: CamMetinleri = {
  grup: "Background and glass",
  anahtar: "Background picture and glass",
  anahtarAciklama:
    "Puts a picture behind the window; the chat and the sidebar turn into frosted glass. Off by default.",
  saydamlikAzaltilmis:
    "The glass is not applied right now because your system is set to reduce transparency.",
  onizleme: "Preview",
  ornek: {
    oturumlar: "Sessions",
    seciliOturum: "Back button in the lesson",
    ikinciOturum: "Live schema: SQL lessons",
    ucuncuOturum: "CHANGELOG 2.1.1 draft",
    anaMetin: "Main text looks like this on glass",
    ikincilMetin: "Secondary text: times, hints and status lines",
    opak: "Code, diff and approval boxes stay opaque",
    yaz: "Message Phoenix",
  },
  okunurluk: "Readability",
  okunurlukNotu: "at the hardest spot of the chosen picture",
  anaMetin: "Main text",
  ikincilMetin: "Secondary text",
  esik: (oran: string) =>
    `At least ${oran} is needed (WCAG AA); the lowest cover is worked out from it.`,
  gorsel: "Picture",
  gorselNotu: "from your computer; never sent to the internet",
  manzaralar: { "kor-vadisi": "Ember Valley", "ogle-yaylasi": "Midday Meadow" },
  dosyadanSec: "Choose a file",
  bulunamadi: (dosya: string) => `${dosya} not found`,
  acilamadi: (dosya: string) => `${dosya} could not be opened`,
  ortuCekildi: {
    karsit: "This picture has very light and very dark areas.",
    diger: "This picture needs a thicker cover.",
    sonuc: (taban: string) =>
      `Below ${taban} cover the secondary text cannot be read; the lowest cover was raised and the cover moved up to it.`,
  },
  dosyaSorunlari: {
    missing: { baslik: "The file you chose is no longer there.", aciklama: "" },
    unreadable: {
      baslik: "The picture could not be opened.",
      aciklama: "The file is damaged or cannot be read.",
    },
    too_large: {
      baslik: "The picture is too large.",
      aciklama: "It can be up to 20 MB and 64 megapixels.",
    },
    unsupported: {
      baslik: "This file cannot be used.",
      aciklama: "Only PNG, JPEG and WebP pictures can be opened.",
    },
    failed: {
      baslik: "The picture could not be loaded.",
      aciklama: "Phoenix could not reach the file.",
    },
  },
  hazirDonuldu: "A ready-made picture is shown instead.",
  yenidenSec: "Choose again",
  ortu: "Cover",
  ortuNotu: "a lower value shows more of the picture",
  taban: (yuzde: string) => `lowest ${yuzde}`,
  bulaniklik: "Blur",
  camNerede: "Where the glass is",
  yer: { hepsi: "Chat and sidebar", kenar: "Sidebar only" },
  dip: "Code, diffs, approval boxes and the message box always stay opaque. The lowest cover is worked out from the lightest and darkest parts of the picture you chose; you cannot go below it.",
};

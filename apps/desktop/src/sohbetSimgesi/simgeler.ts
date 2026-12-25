/** The drawings a chat can have before its name; each is a few strokes on 24 by 24. */
export const CIZIMLER = {
  yildiz: ["m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8Z"],
  kalp: ["M12 20 4.7 12.6a4.6 4.6 0 0 1 7.3-5.5a4.6 4.6 0 0 1 7.3 5.5Z"],
  ates: ["M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-2-1-5 1-9Z"],
  roket: ["M12 3c4 3 5 7 5 11H7c0-4 1-8 5-11Z", "M7 11l-3 4 3 1M17 11l3 4-3 1M10 18v2M14 18v2"],
  ev: ["M4 11 12 4l8 7", "M6 10v10h12V10M10 20v-5h4v5"],
  araba: ["M3 16v-4l2-5h14l2 5v4Z", "M3 12h18M6 16v2M18 16v2M7 14h.01M17 14h.01"],
  kumanda: [
    "M7 8h10a4 4 0 0 1 4 4.5l-.5 3a2.3 2.3 0 0 1-4.2.8L15 14H9l-1.3 2.3a2.3 2.3 0 0 1-4.2-.8l-.5-3A4 4 0 0 1 7 8Z",
    "M8 9.8v2.4M6.8 11h2.4M16 11h.01",
  ],
  muzik: [
    "M9 18V6l10-2v12",
    "M4 18a2.5 2 0 1 0 5 0a2.5 2 0 1 0-5 0M14 16a2.5 2 0 1 0 5 0a2.5 2 0 1 0-5 0",
  ],
  kitap: ["M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2Z", "M4 20a1 1 0 0 0 1 1h14v-3M9 7h6"],
  kod: ["m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"],
  terminal: ["m5 8 4 4-4 4M12 17h7"],
  bocek: [
    "M8 11a4 4 0 0 1 8 0v4a4 4 0 0 1-8 0Z",
    "M9.5 7.5 8 5M14.5 7.5 16 5M8 12H4M20 12h-4M8 16l-3 2M16 16l3 2M12 11v8",
  ],
  kahve: [
    "M5 9h12v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z",
    "M17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 3v3M13 3v3",
  ],
  zil: ["M6 16V11a6 6 0 0 1 12 0v5l2 2H4Z", "M10 21h4"],
  bayrak: ["M6 21V4h12l-3 4 3 4H6"],
  elmas: ["M7 4h10l4 6-9 10L3 10Z", "M3 10h18M9 10l3 10 3-10"],
  gunes: [
    "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
    "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4",
  ],
  ay: ["M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10Z"],
  damla: ["M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"],
  agac: ["M12 3 6.5 11H9l-4 6h14l-4-6h2.5Z", "M12 17v4"],
  para: [
    "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0",
    "M14.5 9.5a2.6 2 0 0 0-5 .5c0 2.5 5 1.5 5 4a2.6 2 0 0 1-5 .5M12 6.5v11",
  ],
  hediye: [
    "M4 11h16v9H4ZM3 7h18v4H3Z",
    "M12 7v13M12 7C8 7 7.5 3.5 10 3.5S12 7 12 7Zm0 0c4 0 4.5-3.5 2-3.5S12 7 12 7Z",
  ],
  resim: ["M4 5h16v14H4Z", "m4 16 5-5 4 4 2-2 5 5M15 9h.01"],
  dunya: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0", "M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"],
} as const satisfies Record<string, readonly string[]>;
export type CizimAdi = keyof typeof CIZIMLER;
export const CIZIM_ADLARI = Object.keys(CIZIMLER) as CizimAdi[];

/** By the names of the variables in `simge.css`. */
export const RENKLER = [
  "gri",
  "kirmizi",
  "turuncu",
  "sari",
  "yesil",
  "mavi",
  "mor",
  "pembe",
] as const;
export type RenkAdi = (typeof RENKLER)[number];

export interface SecilenSimge {
  cizim: CizimAdi;
  renk: RenkAdi;
}

export const simgeYaz = ({ cizim, renk }: SecilenSimge): string => `${cizim}:${renk}`;

/** `null` for one that this version does not know. */
export function simgeOku(yazi: string | null | undefined): SecilenSimge | null {
  const [cizimi, rengi] = (yazi ?? "").split(":");
  const cizim = CIZIM_ADLARI.find((ad) => ad === cizimi);
  const renk = RENKLER.find((ad) => ad === rengi);
  return cizim && renk ? { cizim, renk } : null;
}

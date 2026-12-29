import { createElement } from "react";

type Sekil = readonly [
  etiket: "path" | "circle" | "ellipse" | "rect",
  oznitelikler: Record<string, string>,
];

const yol = (d: string): Sekil => ["path", { d }];
const daire = (cx: string, cy: string, r: string): Sekil => ["circle", { cx, cy, r }];
const elips = (cx: string, cy: string, rx: string, ry: string): Sekil => [
  "ellipse",
  { cx, cy, rx, ry },
];
const kutu = (x: string, y: string, width: string, height: string, rx: string): Sekil => [
  "rect",
  { x, y, width, height, rx },
];

// The design's 24-unit stroke icons, drawn as elements rather than injected markup.
const SIMGELER = {
  plus: [yol("M12 5v14M5 12h14")],
  search: [daire("11", "11", "7"), yol("m20 20-3.5-3.5")],
  igne: [yol("M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6ZM12 15v5")],
  arsiv: [kutu("3", "4", "18", "5", "1.5"), yol("M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4")],
  chat: [yol("M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z")],
  folder: [yol("M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z")],
  projeler: [yol("M8 4h8M5.5 7.5h13"), kutu("3", "11", "18", "9", "2.5")],
  kitaplik: [
    kutu("3", "4", "5", "16", "1"),
    kutu("8", "4", "5", "16", "1"),
    yol("m14.6 5.6 3.4-.9 3.6 13.6-3.4.9Z"),
  ],
  bot: [kutu("4", "8", "16", "12", "3"), yol("M12 4v4M9 14h.01M15 14h.01")],
  key: [daire("8", "15", "4"), yol("m11 12 9-9M17 6l3 3")],
  chev: [yol("m6 9 6 6 6-6")],
  chevr: [yol("m9 6 6 6-6 6")],
  branch: [
    daire("6", "5", "2"),
    daire("6", "19", "2"),
    daire("18", "8", "2"),
    yol("M6 7v10M18 10c0 4-6 3-12 7"),
  ],
  phone: [
    kutu("4", "2.5", "11", "19", "2.8"),
    yol("M8 18.5h3M18 9.5a4 4 0 0 1 0 5M20.3 7a7.5 7.5 0 0 1 0 10"),
  ],
  grid: [
    kutu("3", "3", "7", "9", "1.5"),
    kutu("14", "3", "7", "5", "1.5"),
    kutu("14", "12", "7", "9", "1.5"),
    kutu("3", "16", "7", "5", "1.5"),
  ],
  file: [yol("M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"), yol("M14 3v5h5")],
  term: [yol("m5 8 4 4-4 4M12 17h7")],
  kod: [yol("m7.5 7.5-4.5 4.5 4.5 4.5M16.5 7.5l4.5 4.5-4.5 4.5M13.6 5l-3.2 14")],
  edit: [yol("M4 20h4L19 9l-4-4L4 16Z")],
  arrow: [yol("M5 12h14M13 6l6 6-6 6")],
  alinti: [yol("M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6v1")],
  solOk: [yol("M19 12H5M11 6l-6 6 6 6")],
  up: [yol("M12 19V5M6 11l6-6 6 6")],
  sliders: [
    yol("M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"),
    daire("16", "6", "2"),
    daire("10", "12", "2"),
    daire("18", "18", "2"),
  ],
  shield: [yol("M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4Z")],
  gear: [
    daire("12", "12", "3"),
    yol(
      "M10.4 5 10.6 2.3h2.8L13.6 5a7.2 7.2 0 0 1 2.2.9l2.1-1.7 1.9 1.9-1.7 2.1a7.2 7.2 0 0 1 .9 2.2l2.7.2v2.8l-2.7.2a7.2 7.2 0 0 1-.9 2.2l1.7 2.1-1.9 1.9-2.1-1.7a7.2 7.2 0 0 1-2.2.9l-.2 2.7h-2.8l-.2-2.7a7.2 7.2 0 0 1-2.2-.9l-2.1 1.7-1.9-1.9 1.7-2.1a7.2 7.2 0 0 1-.9-2.2l-2.7-.2v-2.8l2.7-.2a7.2 7.2 0 0 1 .9-2.2L4.2 6.1l1.9-1.9 2.1 1.7a7.2 7.2 0 0 1 2.2-.9Z",
    ),
  ],
  check: [yol("m5 12 5 5 9-10")],
  x: [yol("M6 6l12 12M18 6 6 18")],
  loop: [yol("M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3")],
  cup: [
    yol("M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z"),
    yol("M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"),
  ],
  grip: [
    daire("9", "6", "1"),
    daire("15", "6", "1"),
    daire("9", "12", "1"),
    daire("15", "12", "1"),
    daire("9", "18", "1"),
    daire("15", "18", "1"),
  ],
  dikNokta: [daire("12", "5", "1.4"), daire("12", "12", "1.4"), daire("12", "19", "1.4")],
  dots: [daire("5", "12", "1"), daire("12", "12", "1"), daire("19", "12", "1")],
  lock: [kutu("5", "11", "14", "10", "2"), yol("M8 11V7a4 4 0 0 1 8 0v4")],
  q: [daire("12", "12", "9"), yol("M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01")],
  img: [kutu("3", "4", "18", "16", "2"), daire("9", "10", "2"), yol("m21 16-5-5-9 9")],
  soru: [
    daire("12", "12", "9"),
    yol("M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"),
  ],
  gosterge: [yol("M5.4 18a9 9 0 1 1 13.2 0"), yol("m12 13 3.6-4.6"), daire("12", "13", "1.2")],
  menu: [yol("M4 6h16M4 12h16M4 18h16")],
  liste: [yol("M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01")],
  info: [daire("12", "12", "9"), yol("M12 11v5M12 8h.01")],
  globe: [daire("12", "12", "9"), yol("M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18")],
  alert: [yol("M12 4 2.5 20h19Z"), yol("M12 10v4M12 17h.01")],
  book: [yol("M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2Z"), yol("M4 19V5")],
  "mic-off": [
    yol("M4 4l16 16"),
    yol("M9 10v2a3 3 0 0 0 4.4 2.7M15 11.6V6a3 3 0 0 0-5.7-1.3"),
    yol("M5 11a7 7 0 0 0 10.6 6M19 11a7 7 0 0 1-.9 3.4M12 18v3"),
  ],
  mic: [kutu("9", "3", "6", "12", "3"), yol("M5 11a7 7 0 0 0 14 0M12 18v3")],
  island: [kutu("5", "4", "14", "6", "3"), yol("M3 20h18")],
  note: [yol("M6 3h9l4 4v14H6Z"), yol("M9 12h7M9 16h5")],
  palette: [
    yol("M12 3a9 9 0 1 0 0 18c1 0 2-1 2-2s-1-2 0-3h3a4 4 0 0 0 4-4c0-5-4-9-9-9Z"),
    daire("7.5", "11", "1"),
    daire("10", "7", "1"),
    daire("15", "7.5", "1"),
  ],
  kbd: [kutu("2", "6", "20", "12", "2"), yol("M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10")],
  monitor: [kutu("3", "4", "18", "12", "2"), yol("M8 20h8M12 16v4")],
  cpu: [
    kutu("6", "6", "12", "12", "2"),
    yol("M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"),
  ],
  // The control room's stop, pause and go on (v4c.py).
  stop: [kutu("6", "6", "12", "12", "2")],
  pause: [yol("M9 5v14M15 5v14")],
  play: [yol("M7 5v14l11-7Z")],
  // The settings pages v5 adds to the menu (v5a.py, v5c.py, v5f.py).
  fis: [yol("M9 3v5M15 3v5"), yol("M6 8h12v3a6 6 0 0 1-12 0Z"), yol("M12 17v4")],
  parca: [yol("M5 8h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v4H5v-4a2 2 0 1 0 0-4Z")],
  // The project's room and who is in it (v3.py `users`).
  ekip: [
    daire("9", "8", "3"),
    yol("M3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M21 20c0-2-1-4-3-5"),
  ],
  hafiza: [
    elips("12", "6", "7", "3"),
    yol("M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"),
  ],
  simsek: [yol("M13 3 5 14h6l-1 7 8-11h-6Z")],
  yedek: [kutu("3", "4", "18", "5", "1.5"), yol("M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4")],
  // The usage section and the connection cards (v6a.py).
  saat: [daire("12", "12", "9"), yol("M12 7v5l3 2")],
  yenile: [yol("M20 12a8 8 0 1 1-2.6-5.9"), yol("M20 4v5h-5")],
  indir: [yol("M12 4v11M7 10l5 5 5-5M5 20h14")],
  // A branch of a session (v5d.py).
  catal: [
    daire("6", "5", "2"),
    daire("18", "5", "2"),
    daire("12", "19", "2"),
    yol("M6 7v1a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7M12 11v6"),
  ],
  // Handing work over (v3.py, v6b.py).
  copy: [
    kutu("8", "8", "12", "12", "2"),
    yol("M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"),
  ],
  geri: [yol("M9 14 4 9l5-5"), yol("M4 9h10a6 6 0 0 1 0 12h-3")],
  devret: [yol("M4 19v-3a5 5 0 0 1 5-5h11"), yol("m15 6 5 5-5 5")],
  dis: [yol("M14 5h5v5M19 5l-8 8M11 7H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-5")],
  // The window's own buttons (v6a.py).
  kucult: [yol("M6 12h12")],
  kapla: [kutu("6.5", "6.5", "11", "11", "1")],
  onceki: [kutu("6", "9", "9", "9", "1"), yol("M9 9V6h9v9h-3")],
  kapat: [yol("m6.5 6.5 11 11M17.5 6.5l-11 11")],
  // The sessions side by side (v6e.py).
  bolme1: [kutu("4", "5", "16", "14", "2")],
  bolme2: [kutu("4", "5", "16", "14", "2"), yol("M12 5v14")],
  bolme4: [kutu("4", "5", "16", "14", "2"), yol("M12 5v14M4 12h16")],
  bolme6: [kutu("4", "5", "16", "14", "2"), yol("M9.3 5v14M14.7 5v14M4 12h16")],
  panel: [kutu("3", "5", "18", "14", "2"), yol("M9 5v14")],
  tekbasina: [yol("M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5")],
  degis: [yol("M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4")],
  // The progress card and the page an agent shows (v5d.py).
  cerceve: [kutu("3", "4", "18", "16", "2"), yol("M3 9h18M7 6.5h.01M10 6.5h.01")],
  nokta: [daire("12", "12", "7")],
  yarida: [daire("12", "12", "9"), yol("M10 9v6M14 9v6")],
  imlec: [yol("M5 3l14 7-6 2-2 6Z")],
  // The vault and its map (v3b.py, v6d).
  bag: [
    yol("M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"),
    yol("M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"),
  ],
  kare: [kutu("4", "4", "16", "16", "1.5")],
  yazi: [yol("M5 7V5h14v2M12 5v14M9 19h6")],
  cop: [yol("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13")],
  aktar: [yol("M4 12 20 4l-6 16-3-7Z")],
  bt: [yol("m7 7 10 10-5 4V3l5 4L7 17")],
  wifi: [
    yol("M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"),
    yol("M12 19.5h.01"),
  ],
  eksi: [yol("M5 12h14")],
  sifirla: [yol("M4 12a8 8 0 1 0 2.6-5.9"), yol("M4 4v4.5h4.5")],
  // The command palette and the notification sounds (v5b.py, v5c.py).
  komut: [yol("M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3Z")],
  ses: [yol("M4 10v4h4l5 4V6L8 10Z"), yol("M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11")],
  sessiz: [yol("M4 10v4h4l5 4V6L8 10Z"), yol("m17 10 4 4M21 10l-4 4")],
  oynat: [yol("M8 5v14l11-7Z")],
} satisfies Record<string, readonly Sekil[]>;

export type SimgeAdi = keyof typeof SIMGELER;

interface SimgeProps {
  ad: SimgeAdi;
  boyut?: number;
  kalinlik?: number;
  renk?: string;
}

/** A decorative icon; whatever it sits in carries the accessible name. */
export function Simge({ ad, boyut = 16, kalinlik = 1.8, renk = "currentColor" }: SimgeProps) {
  return (
    <svg
      width={boyut}
      height={boyut}
      viewBox="0 0 24 24"
      fill="none"
      stroke={renk}
      strokeWidth={kalinlik}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {SIMGELER[ad].map(([etiket, oznitelikler]) =>
        createElement(etiket, { key: Object.values(oznitelikler).join(" "), ...oznitelikler }),
      )}
    </svg>
  );
}

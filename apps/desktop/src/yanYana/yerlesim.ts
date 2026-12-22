import { useSyncExternalStore } from "react";

/** The design's measures (v6e.py `dar`, `.x6e-izgara`): no pane is narrower than this. */
const EN_DAR_BOLME = 360;
const ARALIK = 10;
const KENAR_CUBUGU = 280;
/** Under this window width the panes take the sidebar's place. */
const KENAR_SINIRI = 1100;
/** One chat needs less; a window this narrow is a small one with large text. */
const TEK_KENAR_SINIRI = 860;
/** Under this one the header's buttons shrink to icons. */
const DAR_SINIRI = 640;

export interface Yerlesim {
  kenarGizli: boolean;
  dar: boolean;
  /** The places of the panes that are drawn; the others are tabs. */
  gorunenler: number[];
  /** The grid's columns, and how many of them each drawn pane spans. */
  sutunlar: number;
  pay: number[];
}

/** Where the panes go in a window this wide; the focused one is always drawn. */
export function yerlesim(bolmeSayisi: number, odakSirasi: number, genislik: number): Yerlesim {
  const kenarGizli = genislik < (bolmeSayisi > 1 ? KENAR_SINIRI : TEK_KENAR_SINIRI);
  const alan = genislik - (kenarGizli ? 0 : KENAR_CUBUGU) - ARALIK;
  const sigan = Math.max(1, Math.floor(alan / (EN_DAR_BOLME + ARALIK)));
  // Two panes stand side by side; more make two rows where there is room for them.
  const satirlar = bolmeSayisi > 2 && !kenarGizli ? 2 : 1;
  const yanYana = Math.min(sigan, Math.ceil(bolmeSayisi / satirlar));
  const gorunenler = gorunecekler(bolmeSayisi, odakSirasi, yanYana * satirlar);
  const ust = Math.ceil(gorunenler.length / satirlar);
  const alt = gorunenler.length - ust;
  const sutunlar = alt === 0 || alt === ust ? ust : ust * alt;
  return {
    kenarGizli,
    dar: genislik < DAR_SINIRI,
    gorunenler,
    sutunlar,
    pay: gorunenler.map((_, sira) => sutunlar / (sira < ust ? ust : alt)),
  };
}

/** The first panes that fit; a focused one further on takes the last place. */
function gorunecekler(bolmeSayisi: number, odakSirasi: number, yer: number): number[] {
  const ilkler = Array.from({ length: Math.min(bolmeSayisi, yer) }, (_, sira) => sira);
  return ilkler.includes(odakSirasi) ? ilkler : [...ilkler.slice(0, -1), odakSirasi];
}

function boyutuDinle(bildir: () => void): () => void {
  window.addEventListener("resize", bildir);
  return () => window.removeEventListener("resize", bildir);
}

export function usePencereGenisligi(): number {
  return useSyncExternalStore(boyutuDinle, () => window.innerWidth);
}

/** A box by its middle. */
export interface Kutu {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A point a name may stand beside, and the side it goes to. */
export interface Aday {
  x: number;
  y: number;
  yonX: number;
  yonY: number;
}

export interface EtiketIstegi {
  kimlik: string;
  w: number;
  h: number;
  /** The more important name gets its place first. */
  oncelik: number;
  adaylar: readonly Aday[];
}

export interface KonanEtiket extends Kutu {
  /** Which of its places it took; it keeps it while that is free, so names do not jump. */
  yuva: number;
  cipaX: number;
  cipaY: number;
}

export interface Alan {
  sol: number;
  ust: number;
  sag: number;
  alt: number;
}

const UZAKLIKLAR = [8, 22, 38];
const KAYMALAR = [0, 0.3, -0.3, 0.6, -0.6];
const ADAY_YUVASI = UZAKLIKLAR.length * KAYMALAR.length;
const ARALIK = 4;

export function kesisir(a: Kutu, b: Kutu, pay = 0): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pay && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pay;
}

function icinde(kutu: Kutu, alan: Alan): boolean {
  return (
    kutu.x - kutu.w / 2 >= alan.sol &&
    kutu.x + kutu.w / 2 <= alan.sag &&
    kutu.y - kutu.h / 2 >= alan.ust &&
    kutu.y + kutu.h / 2 <= alan.alt
  );
}

function yuvadaki(istek: EtiketIstegi, yuva: number): KonanEtiket | null {
  const aday = istek.adaylar[Math.floor(yuva / ADAY_YUVASI)];
  const uzaklik = UZAKLIKLAR[Math.floor((yuva % ADAY_YUVASI) / KAYMALAR.length)];
  const kayma = KAYMALAR[yuva % KAYMALAR.length];
  if (!aday || uzaklik === undefined || kayma === undefined) {
    return null;
  }
  const { x, y, yonX, yonY } = aday;
  const uzak = uzaklik + (Math.abs(yonX) * istek.w) / 2 + (Math.abs(yonY) * istek.h) / 2;
  const yana = kayma * istek.w;
  return {
    x: x + yonX * uzak - yonY * yana,
    y: y + yonY * uzak + yonX * yana,
    w: istek.w,
    h: istek.h,
    yuva,
    cipaX: x,
    cipaY: y,
  };
}

/** Places the names so that none covers another or an obstacle; one without room is left out. */
export function etiketleriKoy(
  istekler: readonly EtiketIstegi[],
  alan: Alan,
  engeller: readonly Kutu[],
  onceki: ReadonlyMap<string, number>,
): Map<string, KonanEtiket> {
  const dolu: Kutu[] = [...engeller];
  const konanlar = new Map<string, KonanEtiket>();
  const sirali = [...istekler].sort((a, b) => b.oncelik - a.oncelik);
  for (const istek of sirali) {
    const eski = onceki.get(istek.kimlik);
    const yuvalar = Array.from({ length: istek.adaylar.length * ADAY_YUVASI }, (_, yuva) => yuva);
    for (const yuva of eski === undefined ? yuvalar : [eski, ...yuvalar]) {
      const yer = yuvadaki(istek, yuva);
      if (yer && icinde(yer, alan) && !dolu.some((kutu) => kesisir(yer, kutu, ARALIK))) {
        dolu.push(yer);
        konanlar.set(istek.kimlik, yer);
        break;
      }
    }
  }
  return konanlar;
}

/** The point of a box's edge nearest to another point, where a leader line ends. */
export function kenarNoktasi(kutu: Kutu, x: number, y: number): [number, number] {
  const sinirla = (deger: number, orta: number, yari: number) =>
    Math.max(orta - yari, Math.min(orta + yari, deger));
  return [sinirla(x, kutu.x, kutu.w / 2), sinirla(y, kutu.y, kutu.h / 2)];
}

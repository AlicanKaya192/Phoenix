import type { Devir } from "../ekip";
import type { AjanHali, OdaAjani } from "../odaDurumu";
import {
  type AjanYeri,
  ara,
  DERINLIK,
  devirYayi,
  type Geometri,
  type Kamera,
  type Nokta,
  sinirla,
  telNoktasi,
} from "./geometri";

export interface Boyut {
  w: number;
  h: number;
}

export interface Kutu extends Nokta, Boyut {
  id: string;
}

export interface EtiketYeri extends Nokta {
  alfa: number;
  olcek: number;
}

export interface Yerlesim {
  yerler: Map<string, EtiketYeri>;
  /** The placed texts; none of them touches another. */
  kutular: Kutu[];
  /** The texts there was no room for. */
  gizliler: string[];
  /** Which of its places each text took. */
  secilenler: Map<string, number>;
}

interface Engel extends Kutu {
  /** Never covered: the hub and an agent that waits for the user. */
  kesin: boolean;
}

interface Aday {
  id: string;
  boyut: Boyut;
  /** Top left corners to try, the best first. */
  yerler: Nokta[];
  alfa: number;
  /** Smaller goes first. */
  oncelik: number;
  /** Its own agent's icon may touch it. */
  kendiIkonu: string | null;
  /**
   * A name matters more than what it covers: with no free place left it goes over
   * a neighbour's icon or dot, though never over one that waits for the user.
   */
  zorunlu: boolean;
  /** May move up or down to stay in the scene, not only sideways. */
  dikeyKayar: boolean;
}

export const kimlikler = {
  ikon: (ajan: string) => `ik:${ajan}`,
  hap: (ajan: string) => `hp:${ajan}`,
  uc: (ajan: string) => `uc:${ajan}`,
  kunye: (proje: string) => `pb:${proje}`,
  devir: (devir: Pick<Devir, "kimden" | "kime">) => `dv:${devir.kimden}>${devir.kime}`,
  gobek: "gobek",
};

/** The room a scene leaves for texts: away from its edges and its own buttons. */
export function yaziAlani(genislik: number, yukseklik: number) {
  return { x0: 6, y0: 44, x1: genislik - 6, y1: yukseklik - 6 };
}

const YAZI_ARASI = 3;
/** Where on its line an agent's name may sit, the best place first. */
const TEL_PAYLARI = [0.74, 0.68, 0.62, 0.8, 0.56, 0.5, 0.86, 0.44, 0.92, 0.38];
/** In a crowd the name moves sideways, still touching its line. */
const YANA_KAYMALAR = [0.15, -0.15, 0.3, -0.3, 0.4, -0.4, 0.5, -0.5];
const HAL_SIRASI: Record<AjanHali, number> = {
  izin: 2,
  calisiyor: 3,
  sessiz: 3.2,
  sirada: 3.5,
  bosta: 3.6,
  askida: 3.6,
};

export function kesisir(a: Kutu, b: Kutu, pay = 0): boolean {
  return (
    a.x < b.x + b.w + pay && b.x < a.x + a.w + pay && a.y < b.y + b.h + pay && b.y < a.y + a.h + pay
  );
}

function ortala(nokta: Nokta, boyut: Boyut): Nokta {
  return { x: nokta.x - boyut.w / 2, y: nokta.y - boyut.h / 2 };
}

export interface YerlesimGirdisi {
  ajanlar: readonly OdaAjani[];
  devirler: readonly Devir[];
  geometri: Geometri;
  kamera: Kamera;
  yukseklik: number;
  /** A text's size; `null` when it is not on the page. */
  boyut: (id: string) => Boyut | null;
  /** The agents the user points at or has chosen: their names show in the wheel too. */
  isaretli: ReadonlySet<string>;
  /** The places of the last frame, tried first so that a text does not hop about. */
  onceki?: ReadonlyMap<string, number>;
}

/** Where every text goes. What finds no room is hidden and listed, never laid over another. */
export function yerlesim(girdi: YerlesimGirdisi): Yerlesim {
  const { geometri: g, boyut } = girdi;
  const yerler = new Map<string, EtiketYeri>();
  const engeller: Engel[] = [];
  const adaylar: Aday[] = [];

  const gobekBoyu = boyut(kimlikler.gobek);
  if (gobekBoyu && g.e > 0.5) {
    const merkez = girdi.kamera(g.merkez, 20);
    const R = (g.gobekR + 6) * merkez.s;
    const w = Math.max(2 * R, gobekBoyu.w);
    const h = 2 * R + 12 + gobekBoyu.h;
    engeller.push({ id: kimlikler.gobek, x: merkez.x - w / 2, y: merkez.y - R, w, h, kesin: true });
  }
  for (const ajan of girdi.ajanlar) {
    const yer = g.ajanlar.get(ajan.kimlik);
    if (!yer || yer.alfa <= 0.02) {
      continue;
    }
    const ikonId = kimlikler.ikon(ajan.kimlik);
    const ikonBoyu = boyut(ikonId);
    if (ikonBoyu) {
      const q = girdi.kamera(yer.ikon, DERINLIK.ikon);
      const kose = ortala(q, ikonBoyu);
      yerler.set(ikonId, { ...kose, alfa: yer.alfa, olcek: ara(0.8, 1, yer.kap) * q.s });
      engeller.push({ id: ikonId, ...kose, ...ikonBoyu, kesin: false });
    }
    const dugum = girdi.kamera(yer.dugum, dugumDerinligi(ajan, yer));
    const pay = ajan.durum === "izin" ? ara(13, 20, yer.kap) : 12;
    engeller.push({
      id: "dugum",
      x: dugum.x - pay,
      y: dugum.y - pay,
      w: 2 * pay,
      h: 2 * pay,
      kesin: ajan.durum === "izin",
    });
    adaylar.push(...ajanAdaylari(girdi, ajan));
  }
  for (const devir of girdi.devirler) {
    const id = kimlikler.devir(devir);
    const b = boyut(id);
    const yay = devirYayi(g, devir.kimden, devir.kime);
    if (b && yay && yay.alfa > 0) {
      adaylar.push({
        id,
        boyut: b,
        yerler: [0.5, 0.36, 0.64, 0.24, 0.76].map((pay) => {
          const p = girdi.kamera(telNoktasi(yay.noktalar, pay), DERINLIK.dugum);
          return { x: p.x - b.w / 2, y: p.y + 9 };
        }),
        alfa: yay.alfa,
        oncelik: 1.5,
        kendiIkonu: null,
        zorunlu: false,
        dikeyKayar: false,
      });
    }
  }
  for (const kunye of g.kunyeAlfa > 0 ? g.kunyeler : []) {
    const id = kimlikler.kunye(kunye.anahtar);
    const b = boyut(id);
    if (b) {
      const q = girdi.kamera(kunye);
      adaylar.push({
        id,
        boyut: b,
        // A little farther out where the slant brings the wheel closer.
        yerler: [0, 14, 28].map((uzak) => ({
          x: kunye.taraf > 0 ? q.x + uzak : q.x - uzak - b.w,
          y: q.y - b.h / 2,
        })),
        alfa: g.kunyeAlfa,
        oncelik: -1,
        kendiIkonu: null,
        zorunlu: true,
        dikeyKayar: true,
      });
    }
  }
  const { konanlar, gizliler } = yerlestir(
    adaylar.map((aday) => ({ ...aday, ilkSira: girdi.onceki?.get(aday.id) ?? null })),
    engeller,
    yaziAlani(g.genislik, girdi.yukseklik),
  );
  for (const { aday, kutu } of konanlar) {
    yerler.set(aday.id, { x: kutu.x, y: kutu.y, alfa: aday.alfa, olcek: 1 });
  }
  return {
    yerler,
    kutular: konanlar.map(({ kutu }) => kutu),
    gizliler: gizliler.map(({ id }) => id),
    secilenler: new Map(konanlar.map(({ aday, sira }) => [aday.id, sira])),
  };
}

interface SiraliAday extends Aday {
  /** The place to try before all others. */
  ilkSira: number | null;
}

interface Deneme {
  konanlar: { aday: SiraliAday; kutu: Kutu; sira: number }[];
  gizliler: SiraliAday[];
}

/** Names that found no room go ahead of the others in the next try. */
const ONE_ALINAN = 0.25;
const DENEME_SAYISI = 4;

const adsizlar = (deneme: Deneme) => deneme.gizliler.filter(({ zorunlu }) => zorunlu).length;

/** Places the texts by priority; when a name is left out, tries again with it earlier. */
function yerlestir(
  adaylar: readonly SiraliAday[],
  engeller: readonly Engel[],
  alan: ReturnType<typeof yaziAlani>,
): Deneme {
  let sirali = adaylar;
  let eniyi = birKezDene(sirali, engeller, alan);
  let son = eniyi;
  for (let deneme = 1; deneme < DENEME_SAYISI && adsizlar(eniyi) > 0; deneme += 1) {
    const kalanlar = new Set(son.gizliler.map(({ id }) => id));
    sirali = sirali.map((aday) =>
      aday.zorunlu && kalanlar.has(aday.id)
        ? { ...aday, oncelik: Math.min(aday.oncelik, ONE_ALINAN) }
        : aday,
    );
    son = birKezDene(sirali, engeller, alan);
    if (adsizlar(son) < adsizlar(eniyi)) {
      eniyi = son;
    }
  }
  return eniyi;
}

function birKezDene(
  adaylar: readonly SiraliAday[],
  engeller: readonly Engel[],
  alan: ReturnType<typeof yaziAlani>,
): Deneme {
  const konanlar: Deneme["konanlar"] = [];
  const gizliler: SiraliAday[] = [];
  const kesinler = engeller.filter(({ kesin }) => kesin);
  for (const aday of [...adaylar].sort((a, b) => a.oncelik - b.oncelik)) {
    const { w, h } = aday.boyut;
    const uyanlar = aday.yerler
      .map((nokta, sira) => ({
        sira,
        x: sinirla(nokta.x, alan.x0, alan.x1 - w),
        y: aday.dikeyKayar ? sinirla(nokta.y, alan.y0, alan.y1 - h) : nokta.y,
      }))
      .sort((a, b) => Number(b.sira === aday.ilkSira) - Number(a.sira === aday.ilkSira))
      .filter(({ x, y }) => {
        const kutu = { id: aday.id, x, y, w, h };
        const icinde = x >= alan.x0 && x + w <= alan.x1 && y >= alan.y0 && y + h <= alan.y1;
        return icinde && !konanlar.some((oteki) => kesisir(kutu, oteki.kutu, YAZI_ARASI));
      });
    const bosta = (asilamaz: readonly Kutu[]) =>
      uyanlar.find((nokta) => {
        const kutu = { id: aday.id, x: nokta.x, y: nokta.y, w, h };
        return !asilamaz.some((engel) => engel.id !== aday.kendiIkonu && kesisir(kutu, engel, 1));
      });
    const yer = bosta(engeller) ?? (aday.zorunlu ? bosta(kesinler) : undefined);
    if (yer) {
      const { x, y, sira } = yer;
      konanlar.push({ aday, sira, kutu: { id: aday.id, x, y, w, h } });
    } else if (aday.alfa > 0.5) {
      gizliler.push(aday);
    }
  }
  return { konanlar, gizliler };
}

/** An agent that waits for the user stands out of the open fan. */
export function dugumDerinligi(ajan: OdaAjani, yer: Pick<AjanYeri, "kap">): number {
  return DERINLIK.dugum + (ajan.durum === "izin" ? DERINLIK.onay * yer.kap : 0);
}

/** An agent's name on its line and what it does above it, or only its name in the wheel. */
function ajanAdaylari(girdi: YerlesimGirdisi, ajan: OdaAjani): Aday[] {
  const { geometri: g, kamera, boyut } = girdi;
  const yer = g.ajanlar.get(ajan.kimlik);
  const hapBoyu = boyut(kimlikler.hap(ajan.kimlik));
  if (!yer || !hapBoyu) {
    return [];
  }
  const onay = ajan.durum === "izin";
  const isaretli = girdi.isaretli.has(ajan.kimlik);
  const derinlik = dugumDerinligi(ajan, yer);
  const q = kamera(yer.dugum, derinlik);
  const hap = {
    id: kimlikler.hap(ajan.kimlik),
    boyut: hapBoyu,
    kendiIkonu: kimlikler.ikon(ajan.kimlik),
    zorunlu: true,
    dikeyKayar: true,
  };
  const yelpazeAlfa = sinirla((yer.kap - 0.55) / 0.35, 0, 1);
  if (yelpazeAlfa === 0) {
    const carkAlfa = sinirla(1 - yer.kap / 0.35, 0, 1) * yer.alfa;
    return carkAlfa > 0 && (onay || isaretli)
      ? [
          {
            ...hap,
            yerler: carkHapYerleri(q, hapBoyu, Math.cos(yer.aci) >= 0 ? 1 : -1),
            alfa: carkAlfa,
            oncelik: onay ? 0 : 0.5,
          },
        ]
      : [];
  }
  const z = DERINLIK.hap + (derinlik - DERINLIK.dugum) / 2;
  const ustunde = q.y - (onay ? 27 : 19) * q.s;
  const adaylar: Aday[] = [
    {
      ...hap,
      yerler: [
        ...[0, ...YANA_KAYMALAR].flatMap((kayma) =>
          TEL_PAYLARI.map((pay) => {
            const { x, y } = kamera(telNoktasi(yer.tel, pay), z);
            return ortala({ x: x + kayma * hapBoyu.w, y }, hapBoyu);
          }),
        ),
        // The last resort takes the place of the text above the agent.
        ...[0, ...YANA_KAYMALAR].map((kayma) => ({
          x: q.x + (kayma - 0.5) * hapBoyu.w,
          y: ustunde - hapBoyu.h,
        })),
      ],
      alfa: yelpazeAlfa,
      oncelik: onay ? 0 : isaretli ? 0.5 : 1,
    },
  ];
  const ucBoyu = boyut(kimlikler.uc(ajan.kimlik));
  if (ucBoyu) {
    // No room above: the text moves beside the agent, unless it would seem another's.
    const yan = (onay ? 30 : 22) * q.s + 62;
    const yanlar = [
      { x: q.x + yan, y: q.y - ucBoyu.h - 8 },
      { x: q.x - yan - ucBoyu.w, y: q.y - ucBoyu.h - 8 },
    ].filter((kose) => enYakinAjan(girdi, kose, ucBoyu) === ajan.kimlik);
    adaylar.push({
      ...hap,
      id: kimlikler.uc(ajan.kimlik),
      boyut: ucBoyu,
      yerler: [{ x: q.x - ucBoyu.w / 2, y: ustunde - ucBoyu.h }, ...yanlar],
      alfa: yelpazeAlfa,
      oncelik: isaretli ? 2.5 : HAL_SIRASI[ajan.durum],
      zorunlu: false,
      dikeyKayar: false,
    });
  }
  return adaylar;
}

/** The agent of the open project that a text would seem to belong to. */
function enYakinAjan(girdi: YerlesimGirdisi, kose: Nokta, { w, h }: Boyut): string | null {
  const uzakliklar = girdi.ajanlar.flatMap((ajan) => {
    const yer = girdi.geometri.ajanlar.get(ajan.kimlik);
    if (!yer || yer.kap === 0) {
      return [];
    }
    const q = girdi.kamera(yer.dugum, dugumDerinligi(ajan, yer));
    return [
      { kimlik: ajan.kimlik, uzaklik: Math.hypot(kose.x + w / 2 - q.x, kose.y + h / 2 - q.y) },
    ];
  });
  return uzakliklar.sort((a, b) => a.uzaklik - b.uzaklik)[0]?.kimlik ?? null;
}

/** Around the agent: beside it on the outer side first, then ever farther above and below. */
function carkHapYerleri(q: Nokta, { w, h }: Boyut, yon: 1 | -1): Nokta[] {
  const yanda = yon * (w / 2 + 16);
  const uzakta = yanda + yon * 60;
  const yanlar = [yanda, -yanda, uzakta, -uzakta];
  const katlar = [30, 56, 82].flatMap((uzaklik) =>
    [...yanlar, 0, yanda / 2, -yanda / 2].flatMap((x) => [
      { x, y: -uzaklik },
      { x, y: uzaklik },
    ]),
  );
  return [...yanlar.map((x) => ({ x, y: 0 })), ...katlar].map((kayma) =>
    ortala({ x: q.x + kayma.x, y: q.y + kayma.y }, { w, h }),
  );
}

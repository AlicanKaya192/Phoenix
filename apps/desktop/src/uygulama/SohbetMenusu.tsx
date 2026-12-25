import {
  Fragment,
  type MouseEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { oklarlaGez } from "../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { simgeOku } from "../sohbetSimgesi/simgeler";
import type { KlasorYeri } from "./kabuk";
import { useUygulamaMetinleri } from "./metinler";

/** The entries of one menu, without those of the menus that open from it. */
const OGE = ":scope > [role=menuitem], :scope > .alt-yeri > [role=menuitem]";
/** Kept free between the menu and the window's edge. */
const KENAR = 8;

/** What can be done with a chat of the list; what is absent cannot. */
export interface SohbetIsleri {
  onYanaAc?: () => void;
  /** Where its folder can be opened. */
  yerler?: readonly KlasorYeri[];
  onKlasoruAc?: (yer: KlasorYeri) => void;
  sabit?: boolean;
  onSabitle?: (sabit: boolean) => void;
  okunmamis?: boolean;
  onOkunmamis?: (okunmamis: boolean) => void;
  /** An empty name gives back the chat's own. */
  onAdlandir?: (ad: string) => void;
  /** What stands before its name, as the core keeps it; an empty one takes it away. */
  simge?: string | null;
  onSimge?: (simge: string) => void;
  /** The user's own groups, and the one it stands in. */
  gruplar?: readonly string[];
  grup?: string | null;
  /** An empty name takes it out of its group. */
  onTasi?: (grup: string) => void;
  onAltSohbet?: () => void;
  onDallandir?: () => void;
  onYoluKopyala?: () => void;
  onKimligiKopyala?: () => void;
  onSohbetiKopyala?: () => void;
  /** Off the list; the search still finds it. */
  onArsivle?: () => void;
  /** For good; whoever takes it asks the user first. */
  onSil?: () => void;
}

/** What is written in the row of a chat. */
export type YazilanAd = "ad" | "grup";

interface Acik {
  kimlik: string;
  baslik: string;
  x: number;
  y: number;
}

/** The menu a click with the right button opens on a chat, and the name it lets the user write. */
export function useSohbetMenusu(isleri?: (kimlik: string) => SohbetIsleri) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const [adlandirilan, setAdlandirilan] = useState<{ kimlik: string; ne: YazilanAd } | null>(null);
  const kapat = useCallback(() => setAcik(null), []);
  const [simgesi, setSimgesi] = useState<Acik | null>(null);
  const simgeyiKapat = useCallback(() => setSimgesi(null), []);
  return {
    menu: acik &&
      isleri && {
        ...acik,
        isler: isleri(acik.kimlik),
        onAdYaz: (ne: YazilanAd) => setAdlandirilan({ kimlik: acik.kimlik, ne }),
        onSimgeSec: () => setSimgesi(acik),
        onKapat: kapat,
      },
    simge: simgesi &&
      isleri && {
        ...simgesi,
        simge: simgeOku(isleri(simgesi.kimlik).simge),
        onSec: (yeni: string) => isleri(simgesi.kimlik).onSimge?.(yeni),
        onKapat: simgeyiKapat,
      },
    adlandirilan,
    adlandir: (ad: string | null) => {
      if (ad !== null && adlandirilan !== null) {
        const { onAdlandir, onTasi } = isleri?.(adlandirilan.kimlik) ?? {};
        (adlandirilan.ne === "ad" ? onAdlandir : onTasi)?.(ad);
      }
      setAdlandirilan(null);
    },
    ac: ({ kimlik, baslik }: { kimlik: string; baslik: string }, olay: MouseEvent<HTMLElement>) => {
      olay.preventDefault();
      if (isleri) {
        // From the keyboard it comes without a place of its own.
        const { left, bottom } = olay.currentTarget.getBoundingClientRect();
        const yersiz = olay.clientX === 0 && olay.clientY === 0;
        const [x, y] = yersiz ? [left + KENAR, bottom] : [olay.clientX, olay.clientY];
        setAcik({ kimlik, baslik, x, y });
      }
    },
  };
}

interface SohbetMenusuProps extends Acik {
  isler: SohbetIsleri;
  onAdYaz: (ne: YazilanAd) => void;
  onSimgeSec: () => void;
  onKapat: () => void;
}

interface Oge {
  simge?: SimgeAdi;
  ad: string;
  /** The key that picks it while the menu is open. */
  tus?: string;
  is?: () => void;
  /** It opens a menu of its own. */
  alt?: Oge[][];
  /** Of several, this one holds. */
  secili?: boolean;
  tehlikeli?: boolean;
}

const TUS_ADI: Record<string, string> = { backspace: "⌫" };
const YER_SIMGESI: Record<KlasorYeri, SimgeAdi> = {
  files: "folder",
  terminal: "term",
  vs_code: "edit",
};

export function SohbetMenusu({
  baslik,
  x,
  y,
  isler,
  onAdYaz,
  onSimgeSec,
  onKapat,
}: Omit<SohbetMenusuProps, "kimlik">) {
  const { sohbetMenusu: m } = useUygulamaMetinleri();
  const menu = useRef<HTMLDivElement>(null);
  const [yer, setYer] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const { offsetWidth = 0, offsetHeight = 0 } = menu.current ?? {};
    setYer({
      left: Math.max(KENAR, Math.min(x, window.innerWidth - offsetWidth - KENAR)),
      top: Math.max(KENAR, Math.min(y, window.innerHeight - offsetHeight - KENAR)),
    });
  }, [x, y]);

  useEffect(() => {
    const onceki = document.activeElement;
    menu.current?.querySelector<HTMLElement>(OGE)?.focus();
    const disarida = (olay: Event) => {
      if (!menu.current?.contains(olay.target as Node)) {
        onKapat();
      }
    };
    document.addEventListener("pointerdown", disarida);
    window.addEventListener("blur", onKapat);
    window.addEventListener("resize", onKapat);
    return () => {
      document.removeEventListener("pointerdown", disarida);
      window.removeEventListener("blur", onKapat);
      window.removeEventListener("resize", onKapat);
      if (onceki instanceof HTMLElement) {
        onceki.focus();
      }
    };
  }, [onKapat]);

  const { onYanaAc, sabit, onSabitle, okunmamis, onOkunmamis, yerler = [], onKlasoruAc } = isler;
  const { onAdlandir, onSimge, onAltSohbet, onDallandir, onArsivle, onSil } = isler;
  const { gruplar: kendiGruplari = [], grup = null, onTasi } = isler;
  const { onYoluKopyala, onKimligiKopyala, onSohbetiKopyala } = isler;
  const yerAdi: Record<KlasorYeri, string> = {
    files: m.dosyaGezgini,
    terminal: m.terminal,
    vs_code: "VS Code",
  };
  const oge = (
    simge: SimgeAdi,
    ad: string,
    tus: string | undefined,
    is: (() => void) | undefined,
  ): Oge[] => (is ? [{ simge, ad, tus, is }] : []);
  const altMenu = (simge: SimgeAdi, ad: string, alt: Oge[][]): Oge[] => {
    const dolu = alt.filter((ogeler) => ogeler.length > 0);
    return dolu.length > 0 ? [{ simge, ad, alt: dolu }] : [];
  };
  const gruplar: Oge[][] = [
    altMenu("dis", m.ac, [
      oge("grid", m.yanaAc, "y", onYanaAc),
      onKlasoruAc
        ? yerler.map((yer) => ({
            simge: YER_SIMGESI[yer],
            ad: yerAdi[yer],
            is: () => onKlasoruAc(yer),
          }))
        : [],
    ]),
    [
      ...oge("igne", sabit ? m.birak : m.sabitle, "p", onSabitle && (() => onSabitle(!sabit))),
      ...oge(
        "chat",
        okunmamis ? m.okundu : m.okunmamis,
        "u",
        onOkunmamis && (() => onOkunmamis(!okunmamis)),
      ),
      ...oge("edit", m.adlandir, "r", onAdlandir && (() => onAdYaz("ad"))),
      ...oge("palette", m.simgeSec, "i", onSimge && onSimgeSec),
    ],
    onTasi
      ? altMenu("folder", m.tasi, [
          kendiGruplari.map((ad) => ({ ad, secili: ad === grup, is: () => onTasi(ad) })),
          [
            { simge: "plus", ad: m.yeniGrup, is: () => onAdYaz("grup") },
            ...(grup === null ? [] : oge("x", m.gruptanCikar, undefined, () => onTasi(""))),
          ],
        ])
      : [],
    [
      ...oge("catal", m.dallandir, "f", onDallandir),
      ...oge("plus", m.altSohbet, "n", onAltSohbet),
      ...altMenu("dots", m.diger, [
        [
          ...oge("copy", m.sohbetiKopyala, undefined, onSohbetiKopyala),
          ...oge("folder", m.yoluKopyala, undefined, onYoluKopyala),
          ...oge("key", m.kimligiKopyala, undefined, onKimligiKopyala),
        ],
      ]),
    ],
    [
      ...oge("arsiv", m.arsivle, "a", onArsivle),
      ...oge("cop", m.sil, "backspace", onSil).map((biri) => ({ ...biri, tehlikeli: true })),
    ],
  ].filter((ogeler) => ogeler.length > 0);

  return (
    <Menu
      kutu={menu}
      etiket={baslik}
      gruplar={gruplar}
      yer={yer}
      onKapat={onKapat}
      onSec={(is) => {
        onKapat();
        is();
      }}
    />
  );
}

interface MenuProps {
  kutu?: RefObject<HTMLDivElement | null>;
  etiket: string;
  gruplar: Oge[][];
  /** Of the first menu; the others stand beside the entry they open from. */
  yer?: { left: number; top: number };
  /** Closes this one: for a menu that opened from another, back to its entry. */
  onKapat: () => void;
  onSec: (is: () => void) => void;
}

function Menu({ kutu, etiket, gruplar, yer, onKapat, onSec }: MenuProps) {
  const [altAcik, setAltAcik] = useState<string | null>(null);
  const altta = yer === undefined;
  const harfler = (ogeler: Oge[]): Oge[] =>
    ogeler.flatMap((biri) => [biri, ...harfler(biri.alt?.flat() ?? [])]);
  return (
    <div
      ref={kutu}
      className={altta ? "acilir-kutu sohbet-menusu alt" : "acilir-kutu sohbet-menusu"}
      style={yer}
      role="menu"
      aria-label={etiket}
      onContextMenu={(olay) => olay.preventDefault()}
      onKeyDown={(olay) => {
        // A key of a menu is for that one alone, but the letters pick from all.
        const kapatir = altta ? ["Escape", "ArrowLeft"] : ["Escape"];
        if (olay.key === "Tab" && altta) {
          return;
        }
        if (kapatir.includes(olay.key) || olay.key === "Tab") {
          olay.preventDefault();
          olay.stopPropagation();
          onKapat();
          return;
        }
        const tus = olay.key === "Delete" ? "backspace" : olay.key.toLowerCase();
        const bastigi = harfler(gruplar.flat()).find((biri) => biri.tus === tus);
        if (bastigi?.is && !olay.ctrlKey && !olay.altKey && !olay.metaKey) {
          olay.preventDefault();
          olay.stopPropagation();
          onSec(bastigi.is);
          return;
        }
        oklarlaGez(olay, OGE);
        if (olay.defaultPrevented) {
          olay.stopPropagation();
        }
      }}
    >
      {gruplar.map((grup, sira) => (
        <Fragment key={grup[0]?.ad}>
          {sira > 0 && <hr />}
          {grup.map((biri) =>
            biri.alt ? (
              <AltMenu
                key={biri.ad}
                oge={biri}
                acik={altAcik === biri.ad}
                onAcik={(acik) => setAltAcik(acik ? biri.ad : null)}
                onSec={onSec}
              />
            ) : (
              <MenuOgesi
                key={biri.ad}
                oge={biri}
                onUstunde={() => setAltAcik(null)}
                onClick={() => biri.is && onSec(biri.is)}
              />
            ),
          )}
        </Fragment>
      ))}
    </div>
  );
}

function MenuOgesi({
  oge,
  onUstunde,
  onClick,
}: {
  oge: Oge;
  onUstunde: () => void;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={oge.tehlikeli ? "acilir-oge tehlikeli" : "acilir-oge"}
      aria-current={oge.secili ? "true" : undefined}
      onPointerEnter={onUstunde}
      onClick={onClick}
    >
      {(oge.simge ?? oge.secili) && <Simge ad={oge.simge ?? "check"} boyut={15} />}
      <span className="menu-ad">{oge.ad}</span>
      {oge.tus && (
        <span className="kbd" aria-hidden="true">
          {TUS_ADI[oge.tus] ?? oge.tus.toUpperCase()}
        </span>
      )}
    </button>
  );
}

function AltMenu({
  oge,
  acik,
  onAcik,
  onSec,
}: {
  oge: Oge;
  acik: boolean;
  onAcik: (acik: boolean) => void;
  onSec: (is: () => void) => void;
}) {
  const dugme = useRef<HTMLButtonElement>(null);
  const kutu = useRef<HTMLDivElement>(null);
  /** From the keyboard one goes right into it; under the pointer the focus stays. */
  const tusla = useRef(false);
  const [yan, setYan] = useState<{ sola: boolean; yukari: number }>({ sola: false, yukari: 0 });
  useLayoutEffect(() => {
    if (!acik || !dugme.current || !kutu.current) {
      return;
    }
    const { right, top } = dugme.current.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = kutu.current;
    setYan({
      sola: right + offsetWidth + KENAR > window.innerWidth,
      yukari: Math.max(0, top + offsetHeight + KENAR - window.innerHeight),
    });
    if (tusla.current) {
      tusla.current = false;
      kutu.current.querySelector<HTMLElement>(OGE)?.focus();
    }
  }, [acik]);
  return (
    <div className="alt-yeri" onPointerEnter={() => onAcik(true)}>
      <button
        ref={dugme}
        type="button"
        role="menuitem"
        className="acilir-oge"
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={(olay) => {
          tusla.current = olay.detail === 0;
          onAcik(true);
        }}
        onKeyDown={(olay) => {
          if (olay.key === "ArrowRight") {
            olay.preventDefault();
            olay.stopPropagation();
            tusla.current = true;
            onAcik(true);
          }
        }}
      >
        {oge.simge && <Simge ad={oge.simge} boyut={15} />}
        <span className="menu-ad">{oge.ad}</span>
        <span className="menu-ok">
          <Simge ad="chevr" boyut={13} />
        </span>
      </button>
      {acik && (
        <div className={yan.sola ? "alt-kutu sola" : "alt-kutu"} style={{ marginTop: -yan.yukari }}>
          <Menu
            kutu={kutu}
            etiket={oge.ad}
            gruplar={oge.alt ?? []}
            onKapat={() => {
              onAcik(false);
              dugme.current?.focus();
            }}
            onSec={onSec}
          />
        </div>
      )}
    </div>
  );
}

/** The row while its name is written: Enter or leaving it keeps the name, Escape does not. */
export function AdKutusu({
  baslik,
  ne = "ad",
  onBitti,
}: {
  baslik: string;
  /** A group is named from nothing; the chat's name is no part of it. */
  ne?: YazilanAd;
  onBitti: (ad: string | null) => void;
}) {
  const once = ne === "ad" ? baslik : "";
  const { sohbetMenusu: m } = useUygulamaMetinleri();
  const kutu = useRef<HTMLInputElement>(null);
  const bitti = useRef(false);
  useEffect(() => {
    kutu.current?.focus();
    kutu.current?.select();
  }, []);
  const bitir = (ad: string | null) => {
    if (!bitti.current) {
      bitti.current = true;
      onBitti(ad === once ? null : ad);
    }
  };
  return (
    <input
      ref={kutu}
      className="srow srow-ad"
      defaultValue={once}
      placeholder={ne === "ad" ? undefined : m.grupAdi}
      maxLength={120}
      aria-label={ne === "ad" ? m.adlandir : m.grupAdi}
      onBlur={(olay) => bitir(olay.currentTarget.value.trim())}
      onKeyDown={(olay) => {
        if (olay.key === "Enter" && !olay.nativeEvent.isComposing) {
          bitir(olay.currentTarget.value.trim());
        } else if (olay.key === "Escape") {
          bitir(null);
        }
      }}
    />
  );
}

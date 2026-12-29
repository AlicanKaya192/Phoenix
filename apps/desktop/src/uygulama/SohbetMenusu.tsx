import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { type MenuOgesi, menuYeri, SagTikMenusu } from "../ortak/SagTikMenusu";
import type { SimgeAdi } from "../ortak/Simge";
import { simgeOku } from "../sohbetSimgesi/simgeler";
import { useTelefonMetinleri } from "../telefon/metinler";
import type { KlasorYeri } from "./kabuk";
import { useUygulamaMetinleri } from "./metinler";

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
  /** Whether the user's phones see it. */
  telefonda?: boolean;
  onTelefonda?: (telefonda: boolean) => void;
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
        setAcik({ kimlik, baslik, ...menuYeri(olay) });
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
  const telefon = useTelefonMetinleri();
  const { telefonda, onTelefonda } = isler;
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
  ): MenuOgesi[] => (is ? [{ simge, ad, tus, is }] : []);
  const altMenu = (simge: SimgeAdi, ad: string, alt: MenuOgesi[][]): MenuOgesi[] => {
    const dolu = alt.filter((ogeler) => ogeler.length > 0);
    return dolu.length > 0 ? [{ simge, ad, alt: dolu }] : [];
  };
  const gruplar: MenuOgesi[][] = [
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
      ...oge(
        "phone",
        telefonda ? telefon.gizle : telefon.goster,
        undefined,
        onTelefonda && (() => onTelefonda(!telefonda)),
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

  return <SagTikMenusu etiket={baslik} x={x} y={y} gruplar={gruplar} onKapat={onKapat} />;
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

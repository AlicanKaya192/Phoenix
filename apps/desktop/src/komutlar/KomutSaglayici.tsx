import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { KomutPaleti, type PaletSatiri } from "./KomutPaleti";
import {
  type KisayolKaydi,
  type Kisayollar,
  kayitliKisayollar,
  kisayolDene,
  kisayollariKaydet,
  kullanilanKisayollar,
  varsayilanKisayol,
} from "./kisayolAyari";
import { KisayolBaglami, type KisayolSecimi, useKisayolYazimi } from "./kisayollar";
import { useKomutAdlari, useKomutYerleri } from "./komutAdlari";
import {
  KOMUT_KIMLIKLERI,
  type KomutKimligi,
  komutTanimi,
  PALET_KOMUTLARI,
  type PaletKomutu,
} from "./komutlar";
import { useKomutMetinleri } from "./metinler";
import type { KomutMetinleri } from "./metinler/tr";
import { ayniMi, basildiMi, RAKAM, tusBirlesimi } from "./tus";

export interface KomutIsi {
  /** `rakam` is the digit pressed, for the command that takes one. */
  calistir: (rakam: number) => void;
  /** Why it cannot run now; `gizli` where it has no meaning at all. */
  engel?: keyof KomutMetinleri["engeller"] | "gizli";
}

/** Opening the palette is the provider's own work; all the others come from the window. */
export type KomutIsleri = Record<Exclude<KomutKimligi, "komut-paleti">, KomutIsi>;

type IsleriVer = (isler: KomutIsleri) => void;
const IslerBaglami = createContext<IsleriVer>(() => {});

/** Tells the palette and the shortcuts what each command does in the window as it is now. */
export function useKomutIsleri(isler: KomutIsleri): void {
  const ver = useContext(IslerBaglami);
  useLayoutEffect(() => ver(isler));
}

const YAZI_ALANI = "input, textarea, select, [contenteditable='true']";
/** What stands in front of the window and has the keyboard for itself. */
const ONDEKI_PENCERE = "[aria-modal='true'], dialog[open]";

function yaziAlanindaMi({ target }: KeyboardEvent): boolean {
  return target instanceof Element && target.closest(YAZI_ALANI) !== null;
}

/** An input method is composing; its keys choose words. 229 is how older engines say it. */
function yaziBirlesiyorMu(olay: KeyboardEvent): boolean {
  return olay.isComposing || olay.keyCode === 229;
}

interface Basilan {
  kimlik: KomutKimligi;
  rakam: number;
}

/** The command a key press means; `null` for none. */
function basilanKomut(olay: KeyboardEvent, kisayollar: Kisayollar): Basilan | null {
  const basilan = tusBirlesimi(olay);
  if (basilan === null || basilan === "sistem") {
    return null;
  }
  // In a text field a key without Ctrl or Alt belongs to the text.
  if (!basilan.ctrl && !basilan.alt && yaziAlanindaMi(olay)) {
    return null;
  }
  const kimlik = KOMUT_KIMLIKLERI.find((aday) => {
    const kisayol = kisayollar[aday];
    return kisayol !== null && ayniMi(kisayol, basilan);
  });
  if (!kimlik) {
    return null;
  }
  return { kimlik, rakam: kisayollar[kimlik]?.tus === RAKAM ? Number(basilan.tus) : 0 };
}

/** Must never reach the window below, whatever it is or is not a shortcut for. */
const PENCEREYI_KAPATAN = { ctrl: true, alt: false, shift: false, tus: "w" };

/** Where the focus goes back to; a menu that closes behind the palette leaves it to its button. */
function odaktaki(): HTMLElement | null {
  const odak = document.activeElement;
  const menu = odak?.closest("[role=menu], [role=listbox]");
  const dugme = menu?.parentElement?.querySelector<HTMLElement>("[aria-expanded='true']");
  return dugme ?? (odak instanceof HTMLElement ? odak : null);
}

/** Keeps the shortcuts, listens for them, and opens the command palette. */
export function KomutSaglayici({ children }: { children: ReactNode }) {
  const [kayit, setKayit] = useState<KisayolKaydi>(kayitliKisayollar);
  const kisayollar = useMemo(() => kullanilanKisayollar(kayit), [kayit]);
  const [paletAcik, setPaletAcik] = useState(false);
  const isler = useRef<KomutIsleri | null>(null);
  // What can run changes while the palette is open; its text form tells when.
  const [, setEngeller] = useState("");
  const oncekiOdak = useRef<HTMLElement | null>(null);

  const isleriVer = useCallback((yeni: KomutIsleri) => {
    isler.current = yeni;
    setEngeller(
      Object.values(yeni)
        .map(({ engel }) => engel ?? "")
        .join(),
    );
  }, []);

  const paletiKapat = () => {
    flushSync(() => setPaletAcik(false));
    oncekiOdak.current?.focus();
  };

  const calistir = (kimlik: KomutKimligi, rakam: number) => {
    if (kimlik === "komut-paleti") {
      oncekiOdak.current = odaktaki();
      setPaletAcik(true);
      return;
    }
    const is = isler.current?.[kimlik];
    if (is && is.engel === undefined) {
      is.calistir(rakam);
    }
  };

  useEffect(() => {
    const tus = (olay: KeyboardEvent) => {
      if (olay.defaultPrevented || yaziBirlesiyorMu(olay)) {
        return;
      }
      const basilan = basilanKomut(olay, kisayollar);
      if (!basilan) {
        if (basildiMi(olay, PENCEREYI_KAPATAN)) {
          olay.preventDefault();
        }
        return;
      }
      // The browser's own meaning of the keys, such as printing, never shows up instead.
      olay.preventDefault();
      if (!olay.repeat && document.querySelector(ONDEKI_PENCERE) === null) {
        calistir(basilan.kimlik, basilan.rakam);
      }
    };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  });

  const secim = useMemo<KisayolSecimi>(() => {
    const yaz = (yeni: KisayolKaydi) => {
      setKayit(yeni);
      kisayollariKaydet(yeni);
    };
    const degistir: KisayolSecimi["degistir"] = (kimlik, kisayol) => {
      const sonuc = kisayolDene(kisayollar, kimlik, kisayol);
      if ("kisayol" in sonuc) {
        // The default itself is not kept, so that a later version can change it.
        const { [kimlik]: _, ...otekiler } = kayit;
        const varsayilan = varsayilanKisayol(kimlik);
        const ayni = varsayilan !== null && ayniMi(varsayilan, sonuc.kisayol);
        yaz(ayni ? otekiler : { ...otekiler, [kimlik]: sonuc.kisayol });
      }
      return sonuc;
    };
    return {
      kisayollar,
      degistir,
      kaldir: (kimlik) => yaz({ ...kayit, [kimlik]: null }),
      sifirla: (kimlik) => {
        const varsayilan = varsayilanKisayol(kimlik);
        return varsayilan && degistir(kimlik, varsayilan);
      },
    };
  }, [kayit, kisayollar]);

  return (
    <KisayolBaglami value={secim}>
      <IslerBaglami value={isleriVer}>
        {children}
        {paletAcik && (
          <Palet
            isler={isler.current}
            kisayollar={kisayollar}
            onKapat={paletiKapat}
            onCalistir={(kimlik) => {
              paletiKapat();
              calistir(kimlik, 0);
            }}
          />
        )}
      </IslerBaglami>
    </KisayolBaglami>
  );
}

interface PaletProps {
  isler: KomutIsleri | null;
  kisayollar: Kisayollar;
  onKapat: () => void;
  onCalistir: (kimlik: PaletKomutu) => void;
}

function Palet({ isler, kisayollar, onKapat, onCalistir }: PaletProps) {
  const m = useKomutMetinleri();
  const adlar = useKomutAdlari();
  const yerler = useKomutYerleri();
  const yaz = useKisayolYazimi();
  const satirlar = PALET_KOMUTLARI.flatMap((kimlik): PaletSatiri<PaletKomutu>[] => {
    const { simge, yer } = komutTanimi(kimlik);
    const engel = isler?.[kimlik].engel;
    if (yer === null || engel === "gizli") {
      return [];
    }
    return [
      {
        kimlik,
        simge,
        ad: adlar[kimlik],
        yer: yerler[yer],
        tuslar: yaz(kisayollar[kimlik]),
        engel: engel && m.engeller[engel],
      },
    ];
  });
  return <KomutPaleti satirlar={satirlar} onCalistir={onCalistir} onKapat={onKapat} />;
}

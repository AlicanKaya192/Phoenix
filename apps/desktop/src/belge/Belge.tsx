import {
  type ComponentProps,
  type CSSProperties,
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { oklarlaGez } from "../ortak/acilirMenu";
import { BILESENLER } from "../sohbet/AjanMesaji";
import "./belge.css";
import { type BelgeSecimi, blokla, secimiOku } from "./bloklar";
import { HucreBaglami, SecmeliHucre } from "./SecmeliHucre";

/** Long enough to be found with the eye, and then the page is quiet again. */
const YENI_MS = 4_000;
const YENI_YOK: ReadonlySet<string> = new Set();

const BLOK = "[data-blok][data-yazi]";

const BELGE_BILESENLERI: Components = { ...BILESENLER, code: Kod, td: Hucre };

interface BelgeProps {
  /** Markdown from an agent: data, drawn as its answers are. */
  metin: string;
  secim: BelgeSecimi | null;
  /** Absent where nothing can be said about it. */
  onSec?: (secim: BelgeSecimi) => void;
  /** Drawn beside the picked block, or under it where the page is narrow. */
  kutu?: ReactNode;
}

/** A document whose blocks can be picked, with the mouse or the keyboard. */
export function Belge({ metin, secim, onSec, kutu }: BelgeProps) {
  const secenekler = useContext(HucreBaglami)?.secenekler ?? null;
  const sayfa = useRef<HTMLDivElement>(null);
  const [durak, setDurak] = useState<string | null>(null);
  const yeniler = useYeniler(sayfa, metin);
  const yer = useBlokYeri(sayfa, secim?.blok ?? null, metin);

  // The box is gone and the focus with it: it goes back to the block.
  const acikti = useRef(false);
  useEffect(() => {
    if (acikti.current && !secim && document.activeElement === document.body) {
      sayfa.current?.querySelector<HTMLElement>(`${BLOK}[tabindex="0"]`)?.focus();
    }
    acikti.current = secim !== null;
  }, [secim]);

  const sec = (hedef: Element, isaretli: Selection | null) => {
    const secilen = secimiOku(hedef, isaretli);
    if (secilen) {
      setDurak(secilen.blok);
      onSec?.(secilen);
    }
  };
  const tikla = (olay: MouseEvent) => {
    const hedef = olay.target as Element;
    if (!hedef.closest("a, button, [role=menu]")) {
      sec(hedef, window.getSelection());
    }
  };
  const tus = (olay: KeyboardEvent<HTMLElement>) => {
    const hedef = olay.target as HTMLElement;
    if (!hedef.matches(BLOK)) {
      return;
    }
    if (olay.key === "Enter" || olay.key === " ") {
      olay.preventDefault();
      sec(hedef, null);
      return;
    }
    oklarlaGez(olay, BLOK);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the blocks in it take the focus and the keys
    <div
      ref={sayfa}
      className="belge"
      onClick={onSec && tikla}
      onKeyDown={onSec && tus}
      onFocus={(olay) => {
        if (olay.target.matches(BLOK)) {
          setDurak(olay.target.dataset.blok ?? null);
        }
      }}
    >
      <div className="belge-metin">
        <Markdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[
            [
              blokla,
              {
                secilebilir: onSec !== undefined,
                secili: secim?.blok ?? null,
                durak,
                yeniler,
                secenekler,
              },
            ],
          ]}
          components={BELGE_BILESENLERI}
        >
          {metin}
        </Markdown>
      </div>
      {secim && yer && (
        <div
          className="belge-yan"
          style={{ "--ust": `${yer.ust}px`, "--alt": `${yer.alt}px` } as CSSProperties}
        >
          {kutu}
        </div>
      )}
    </div>
  );
}

type SayfaYeri = React.RefObject<HTMLDivElement | null>;

/** The blocks the last version of the text brought, for a moment. */
function useYeniler(sayfa: SayfaYeri, metin: string): ReadonlySet<string> {
  const onceki = useRef<ReadonlySet<string> | null>(null);
  const [yeniler, setYeniler] = useState(YENI_YOK);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another text draws other blocks
  useLayoutEffect(() => {
    const simdiki = new Set(
      [...(sayfa.current?.querySelectorAll<HTMLElement>("[data-blok]") ?? [])].map(
        (blok) => blok.dataset.blok ?? "",
      ),
    );
    const eski = onceki.current;
    onceki.current = simdiki;
    if (!eski) {
      return;
    }
    setYeniler(new Set([...simdiki].filter((blok) => !eski.has(blok))));
    const bekleme = setTimeout(() => setYeniler(YENI_YOK), YENI_MS);
    return () => clearTimeout(bekleme);
  }, [sayfa, metin]);
  return yeniler;
}

/** Where the block begins and ends on the page. One a new version took away leaves its place. */
function useBlokYeri(
  sayfa: SayfaYeri,
  blok: string | null,
  metin: string,
): { ust: number; alt: number } | null {
  const [yer, setYer] = useState<{ ust: number; alt: number } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another text puts the block elsewhere
  useLayoutEffect(() => {
    const olc = () => {
      const oge = [...(sayfa.current?.querySelectorAll<HTMLElement>("[data-blok]") ?? [])].find(
        (aday) => aday.dataset.blok === blok,
      );
      if (!oge || !sayfa.current) {
        return;
      }
      const bas = sayfa.current.getBoundingClientRect().top;
      const { top, bottom } = oge.getBoundingClientRect();
      setYer({ ust: top - bas, alt: bottom - bas });
    };
    olc();
    if (!sayfa.current || typeof ResizeObserver === "undefined") {
      return;
    }
    const boyut = new ResizeObserver(olc);
    boyut.observe(sayfa.current);
    return () => boyut.disconnect();
  }, [sayfa, blok, metin]);
  return yer;
}

/** Code in the text. A path that does not fit its column breaks after a folder, not within a name. */
function Kod({ node: _, children, ...ozellikler }: ComponentProps<"code"> & ExtraProps) {
  const parcalar = typeof children === "string" ? children.split(/(?<=\/)/) : [];
  return (
    <code {...ozellikler}>
      {parcalar.length < 2
        ? children
        : parcalar.map((parca, sira) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a path never change places
            <Fragment key={sira}>
              {sira > 0 && <wbr />}
              {parca}
            </Fragment>
          ))}
    </code>
  );
}

interface HucreIsaretleri {
  "data-sutun"?: number;
  "data-bas"?: number;
  "data-son"?: number;
  "data-deger"?: string;
}

function Hucre({
  node: _,
  children,
  "data-sutun": sutun,
  "data-bas": bas = 0,
  "data-son": son = 0,
  "data-deger": deger = "",
  ...ozellikler
}: ComponentProps<"td"> & ExtraProps & HucreIsaretleri) {
  return (
    <td {...ozellikler}>
      {sutun === undefined ? (
        children
      ) : (
        <SecmeliHucre sutun={sutun} bas={bas} son={son} deger={deger}>
          {children}
        </SecmeliHucre>
      )}
    </td>
  );
}

import {
  Fragment,
  type MouseEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { oklarlaGez } from "./acilirMenu";
import { Simge, type SimgeAdi } from "./Simge";

/** The entries of one menu, without those of the menus that open from it. */
const OGE = ":scope > [role=menuitem], :scope > .alt-yeri > [role=menuitem]";
/** Kept free between the menu and the window's edge. */
const KENAR = 8;
const TUS_ADI: Record<string, string> = { backspace: "⌫" };

export interface MenuOgesi {
  simge?: SimgeAdi;
  ad: string;
  /** The key that picks it while the menu is open. */
  tus?: string;
  is?: () => void;
  /** It opens a menu of its own. */
  alt?: MenuOgesi[][];
  /** Of several, this one holds. */
  secili?: boolean;
  tehlikeli?: boolean;
}

/** Where a menu opens that was asked for on a row: from the keyboard it comes without a place. */
export function menuYeri(olay: MouseEvent<HTMLElement>): { x: number; y: number } {
  const { left, bottom } = olay.currentTarget.getBoundingClientRect();
  const yersiz = olay.clientX === 0 && olay.clientY === 0;
  return yersiz ? { x: left + KENAR, y: bottom } : { x: olay.clientX, y: olay.clientY };
}

interface SagTikMenusuProps {
  etiket: string;
  x: number;
  y: number;
  /** A line stands between the groups. */
  gruplar: MenuOgesi[][];
  onKapat: () => void;
}

/** The menu a click with the right button opens. */
export function SagTikMenusu({ etiket, x, y, gruplar, onKapat }: SagTikMenusuProps) {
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

  // Beside the page, not in the row it was asked for on: a list cuts off what leaves it.
  return createPortal(
    <Menu
      kutu={menu}
      etiket={etiket}
      gruplar={gruplar}
      yer={yer}
      onKapat={onKapat}
      onSec={(is) => {
        onKapat();
        is();
      }}
    />,
    document.body,
  );
}

interface MenuProps {
  kutu?: RefObject<HTMLDivElement | null>;
  etiket: string;
  gruplar: MenuOgesi[][];
  /** Of the first menu; the others stand beside the entry they open from. */
  yer?: { left: number; top: number };
  /** Closes this one: for a menu that opened from another, back to its entry. */
  onKapat: () => void;
  onSec: (is: () => void) => void;
}

function Menu({ kutu, etiket, gruplar, yer, onKapat, onSec }: MenuProps) {
  const [altAcik, setAltAcik] = useState<string | null>(null);
  const altta = yer === undefined;
  const harfler = (ogeler: MenuOgesi[]): MenuOgesi[] =>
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
              <Satir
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

function Satir({
  oge,
  onUstunde,
  onClick,
}: {
  oge: MenuOgesi;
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
  oge: MenuOgesi;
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

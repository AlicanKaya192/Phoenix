import {
  type CSSProperties,
  createContext,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useBelgeMetinleri } from "./metinler";
import "./belge.css";
import {
  genisligiKaydet,
  ILK_GENISLIK,
  kayitliGenislik,
  PANEL_EN_AZ,
  type PanelAdi,
  type PanelYeri,
  panelGenisligi,
  SOHBET_EN_AZ,
  USTTE_KALAN,
} from "./panelGenisligi";

/** How far one press of an arrow key moves the edge. */
const ADIM = 16;

/** Whether a panel stands in the column beside the chat, which has the width and the edge. */
export const SutunBaglami = createContext(false);

/**
 * The width of a panel beside the chat: the style for its `aside`, and the edge that has to
 * stand in it. The stylesheet holds the width to the window, so that it fits at once.
 */
export function usePanelGenisligi(panel: PanelAdi): { stil?: CSSProperties; kenar: ReactNode } {
  const sutunda = useContext(SutunBaglami);
  const [istenenler, setIstenenler] = useState<Partial<Record<PanelAdi, number | null>>>({});
  if (sutunda) {
    return { kenar: null };
  }
  const { [panel]: istenen = kayitliGenislik(panel) } = istenenler;
  const genislik = istenen ?? ILK_GENISLIK[panel];
  const stil = {
    "--panel": `${genislik}px`,
    "--panel-en-az": `${PANEL_EN_AZ}px`,
    "--sohbet-en-az": `${SOHBET_EN_AZ}px`,
    "--ustte-kalan": `${USTTE_KALAN}px`,
  } as CSSProperties;
  return {
    stil,
    kenar: (
      <PanelKenari
        genislik={genislik}
        onGenislik={(yeni) => setIstenenler((onceki) => ({ ...onceki, [panel]: yeni }))}
        onBirak={(son) => genisligiKaydet(panel, son)}
      />
    ),
  };
}

interface PanelKenariProps {
  genislik: number;
  /** `null` is the first width again. */
  onGenislik: (genislik: number | null) => void;
  /** The user is done with it at this width. */
  onBirak: (genislik: number | null) => void;
}

function PanelKenari({ genislik, onGenislik, onBirak }: PanelKenariProps) {
  const m = useBelgeMetinleri();
  const oge = useRef<HTMLDivElement>(null);
  const yer = useYeri(oge);
  const tutulan = useRef<{ x: number; genislik: number } | null>(null);
  const { simdi, enCok } = panelGenisligi(genislik, yer);

  const ayarla = (istenen: number) => {
    const { simdi: yeni } = panelGenisligi(istenen, yer);
    onGenislik(yeni);
    return yeni;
  };
  const tut = (olay: PointerEvent<HTMLElement>) => {
    if (olay.button === 0) {
      // The pointer may leave the thin edge, and stand over the preview's own page.
      olay.currentTarget.setPointerCapture(olay.pointerId);
      tutulan.current = { x: olay.clientX, genislik: simdi };
    }
  };
  const cekilen = ({ clientX }: PointerEvent) =>
    tutulan.current && tutulan.current.genislik + tutulan.current.x - clientX;
  const cek = (olay: PointerEvent) => {
    const istenen = cekilen(olay);
    if (istenen !== null) {
      ayarla(istenen);
    }
  };
  const birak = (olay: PointerEvent) => {
    const istenen = cekilen(olay);
    // A press that moved nothing is no choice of a width.
    if (istenen !== null && istenen !== tutulan.current?.genislik) {
      onBirak(ayarla(istenen));
    }
    tutulan.current = null;
  };
  const tus = (olay: KeyboardEvent) => {
    const hedefler: Record<string, number> = {
      ArrowLeft: simdi + ADIM,
      ArrowRight: simdi - ADIM,
      Home: PANEL_EN_AZ,
      End: enCok,
    };
    const hedef = hedefler[olay.key];
    if (hedef !== undefined) {
      olay.preventDefault();
      onBirak(ayarla(hedef));
    }
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: an edge that is moved, not a rule between texts
    <div
      ref={oge}
      role="separator"
      className="panel-kenari"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={m.genislik}
      title={m.genislikIpucu}
      aria-valuemin={PANEL_EN_AZ}
      aria-valuemax={enCok}
      aria-valuenow={simdi}
      onPointerDown={tut}
      onPointerMove={cek}
      onPointerUp={birak}
      onPointerCancel={birak}
      onDoubleClick={() => {
        onGenislik(null);
        onBirak(null);
      }}
      onKeyDown={tus}
    />
  );
}

/** Before it is measured, and on a page without a layout. */
const SINIRSIZ: PanelYeri = { cerceve: Number.MAX_SAFE_INTEGER, kenar: 0, ustte: false };

/** The room the panel shares, as the window has it now. */
function useYeri(oge: RefObject<HTMLElement | null>): PanelYeri {
  const [yer, setYer] = useState(SINIRSIZ);
  useLayoutEffect(() => {
    const panel = oge.current?.parentElement;
    const cerceve = panel?.parentElement;
    if (!panel || !cerceve) {
      return;
    }
    const olc = () => {
      if (cerceve.clientWidth > 0) {
        setYer({
          cerceve: cerceve.clientWidth,
          kenar: cerceve.querySelector<HTMLElement>(":scope > .side")?.offsetWidth ?? 0,
          ustte: getComputedStyle(panel).position === "absolute",
        });
      }
    };
    olc();
    window.addEventListener("resize", olc);
    return () => window.removeEventListener("resize", olc);
  }, [oge]);
  return yer;
}

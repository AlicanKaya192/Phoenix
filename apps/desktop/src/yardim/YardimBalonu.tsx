import {
  type PointerEvent as IsaretciOlayi,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Simge } from "../ortak/Simge";
import { useYardimMetinleri } from "./metinler";
import "./yardim.css";
import { balonYeri, type Yer } from "./yerlesim";

const ACILMA_MS = 300;
/** Long enough to cross the gap between the button and the balloon. */
const KAPANMA_MS = 150;

interface YardimBalonuProps {
  /** The setting's own name. */
  ad: string;
  /** One sentence that says what the setting is. */
  ne: string;
  /** What choosing one way or the other leads to. */
  degisen: string;
  /** Drawn open; the design's sample shows one. */
  ilkAcik?: boolean;
}

/**
 * The question mark beside a setting that may puzzle. The balloon opens under
 * the pointer after a moment, at once with the keyboard, and with a touch.
 */
export function YardimBalonu({ ad, ne, degisen, ilkAcik = false }: YardimBalonuProps) {
  const m = useYardimMetinleri();
  const kimlik = useId();
  const dugme = useRef<HTMLButtonElement>(null);
  const balon = useRef<HTMLDivElement>(null);
  const zamanlayici = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [acik, setAcik] = useState(ilkAcik);
  const [yer, setYer] = useState<Yer | null>(null);

  const birazdan = useCallback((yeni: boolean, ms: number) => {
    clearTimeout(zamanlayici.current);
    zamanlayici.current = setTimeout(() => setAcik(yeni), ms);
  }, []);
  const hemen = useCallback((yeni: boolean) => {
    clearTimeout(zamanlayici.current);
    setAcik(yeni);
  }, []);
  useEffect(() => () => clearTimeout(zamanlayici.current), []);

  const yerlestir = useCallback(() => {
    if (!dugme.current || !balon.current) {
      return;
    }
    const { width, height } = balon.current.getBoundingClientRect();
    const serit = getComputedStyle(document.documentElement).getPropertyValue("--serit-yukseklik");
    setYer(
      balonYeri(
        dugme.current.getBoundingClientRect(),
        { width, height },
        { width: document.documentElement.clientWidth, height: window.innerHeight },
        Number.parseFloat(serit) || 0,
      ),
    );
  }, []);
  useLayoutEffect(() => {
    if (acik) {
      yerlestir();
    }
  }, [acik, yerlestir]);

  useEffect(() => {
    if (!acik) {
      return;
    }
    const kapat = () => hemen(false);
    const tus = (olay: KeyboardEvent) => {
      if (olay.key === "Escape") {
        kapat();
      }
    };
    const disarida = (olay: Event) => {
      if (!dugme.current?.parentElement?.contains(olay.target as Node)) {
        kapat();
      }
    };
    window.addEventListener("keydown", tus);
    window.addEventListener("resize", yerlestir);
    // The balloon stands still while the page under it moves.
    document.addEventListener("scroll", kapat, true);
    document.addEventListener("pointerdown", disarida);
    return () => {
      window.removeEventListener("keydown", tus);
      window.removeEventListener("resize", yerlestir);
      document.removeEventListener("scroll", kapat, true);
      document.removeEventListener("pointerdown", disarida);
    };
  }, [acik, hemen, yerlestir]);

  /** A finger does not hover; its press opens the balloon. */
  const fareyle = (is: () => void) => (olay: IsaretciOlayi) => {
    if (olay.pointerType !== "touch") {
      is();
    }
  };

  const yonler = `${yer?.yukari ? " yukari" : ""}${yer?.sola ? " sola" : ""}`;
  return (
    <div
      className="yardim"
      onPointerEnter={fareyle(() => birazdan(true, ACILMA_MS))}
      onPointerLeave={fareyle(() => birazdan(false, KAPANMA_MS))}
    >
      <button
        ref={dugme}
        type="button"
        className={acik ? "yardim-dugme acik" : "yardim-dugme"}
        aria-label={m.buNe(ad)}
        aria-describedby={kimlik}
        onFocus={(olay) => {
          if (olay.currentTarget.matches(":focus-visible")) {
            hemen(true);
          }
        }}
        onBlur={() => hemen(false)}
        onClick={() => hemen(true)}
      >
        <Simge ad="soru" boyut={15} />
      </button>
      <div
        ref={balon}
        id={kimlik}
        role="tooltip"
        className={`yardim-balon${yonler}`}
        hidden={!acik}
        style={yer ? { left: yer.left, top: yer.top } : undefined}
      >
        <strong>{ad}</strong>
        <p>{ne}</p>
        <p>
          <em>{m.neyiDegistirir}</em> {degisen}
        </p>
      </div>
    </div>
  );
}

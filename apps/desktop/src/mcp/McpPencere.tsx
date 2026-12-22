import { type ReactNode, useId } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import type { McpEndpoint } from "../protokol/uretilen/McpEndpoint";
import { ucMetni } from "./komut";
import { useMcpMetinleri } from "./metinler";
import "../uygulama/iceAktarma.css";
import "./mcp.css";

interface McpPencereProps {
  simge: SimgeAdi;
  baslik: string;
  genis?: boolean;
  /** Something runs or is being saved: what becomes of it is still to be told. */
  suruyor?: boolean;
  /** Why the last attempt did nothing; in sight however long the rest is. */
  sorun?: string | null;
  onKapat: () => void;
  /** Beside the button that closes. */
  dugmeler: ReactNode;
  /** The closing button's name; "İptal" unless there is nothing left to give up. */
  kapatmaAdi?: string;
  children: ReactNode;
}

/** The page's dialogs (v5c.py `pencere`). The focus starts on the button that does nothing. */
export function McpPencere({
  simge,
  baslik,
  genis = false,
  suruyor = false,
  sorun = null,
  onKapat,
  dugmeler,
  kapatmaAdi,
  children,
}: McpPencereProps) {
  const m = useMcpMetinleri();
  const kimlik = useId();
  const iptal = useIlkOdak<HTMLButtonElement>();
  const kapat = () => {
    if (!suruyor) {
      onKapat();
    }
  };
  return (
    <div className="x4a-dim mcp-dim">
      <div
        className="mcp-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={kimlik}
        data-genis={genis || undefined}
        data-odak="icinde"
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            kapat();
          }
        }}
      >
        <div className="mcp-bas">
          <Simge ad={simge} boyut={16} />
          <h2 id={kimlik}>{baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={kapat} />
        </div>
        <div className="mcp-govde">{children}</div>
        {sorun && <Sorun>{sorun}</Sorun>}
        <div className="mcp-dugmeler">
          <button ref={iptal} type="button" className="btn2" onClick={kapat}>
            {kapatmaAdi ?? m.iptal}
          </button>
          {dugmeler}
        </div>
      </div>
    </div>
  );
}

/** What runs or is connected to, to the letter. */
export function UcKutusu({ uc }: { uc: McpEndpoint }) {
  return (
    <div className="cmd mono mcp-komut">
      {uc.kind === "command" && <span className="faint">$</span>}
      <span>{ucMetni(uc)}</span>
    </div>
  );
}

interface DegerSatirlariProps {
  baslik: string;
  adlar: readonly string[];
}

/** The names of the variables; there is nothing to show of a value. */
export function DegerSatirlari({ baslik, adlar }: DegerSatirlariProps) {
  const m = useMcpMetinleri();
  if (adlar.length === 0) {
    return null;
  }
  return (
    <div className="mcp-kv">
      <span className="flbl">{baslik}</span>
      <ul>
        {adlar.map((ad) => (
          <li key={ad}>
            <span className="mono">{ad}</span>
            <Maske />
            <span className="faint">{m.anahtarliktan}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const MASKE = [1, 2, 3, 4, 5, 6, 7, 8] as const;

function Maske() {
  return (
    <span className="mcp-maske" aria-hidden="true">
      {MASKE.map((nokta) => (
        <i key={nokta} />
      ))}
    </span>
  );
}

export function Risk({ children }: { children: ReactNode }) {
  return (
    <p className="mcp-risk">
      <Simge ad="alert" boyut={15} />
      <span>{children}</span>
    </p>
  );
}

/** Why the last attempt did nothing; read out as it appears. */
export function Sorun({ children }: { children: ReactNode }) {
  return (
    <p className="mcp-sorun" role="alert">
      {children}
    </p>
  );
}

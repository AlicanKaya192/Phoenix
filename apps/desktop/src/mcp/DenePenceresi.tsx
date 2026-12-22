import { Simge } from "../ortak/Simge";
import type { McpServer } from "../protokol/uretilen/McpServer";
import type { McpTrial } from "../protokol/uretilen/McpTrial";
import { denemeMetni } from "./cevaplar";
import { DegerSatirlari, McpPencere, Risk, Sorun, UcKutusu } from "./McpPencere";
import { useMcpMetinleri } from "./metinler";

interface DenePenceresiProps {
  sunucu: McpServer;
  /** `null` until the server has been tried. */
  sonuc?: McpTrial | null;
  /** Why it was not tried at all. */
  sorun?: string | null;
  suruyor?: boolean;
  onCalistir: () => void;
  onKapat: () => void;
}

/** Runs a server once, after showing what will run (v5c.py `mcp_dene`), and lists its tools. */
export function DenePenceresi({
  sunucu,
  sonuc = null,
  sorun = null,
  suruyor = false,
  onCalistir,
  onKapat,
}: DenePenceresiProps) {
  const m = useMcpMetinleri();
  return (
    <McpPencere
      simge="play"
      baslik={m.deneBasligi(sunucu.name)}
      suruyor={suruyor}
      sorun={sorun}
      onKapat={onKapat}
      kapatmaAdi={sonuc ? m.kapat : undefined}
      dugmeler={
        !sonuc && (
          <button
            type="button"
            className="btn2 pri"
            aria-disabled={suruyor || undefined}
            onClick={() => {
              // Not disabled meanwhile: a disabled button would lose the focus.
              if (!suruyor) {
                onCalistir();
              }
            }}
          >
            {suruyor ? m.calisiyor : m.calistir}
          </button>
        )
      }
    >
      {sonuc ? (
        <Sonuc sonuc={sonuc} />
      ) : (
        <>
          <p className="mcp-p">{m.deneMetni}</p>
          <UcKutusu uc={sunucu.endpoint} />
          <DegerSatirlari
            baslik={m.ortam}
            adlar={sunucu.variables.map((degisken) => degisken.name)}
          />
          <Risk>{m.deneRiski}</Risk>
        </>
      )}
    </McpPencere>
  );
}

/** The tools as the server describes them: plain text, whatever it holds. */
function Sonuc({ sonuc }: { sonuc: McpTrial }) {
  const m = useMcpMetinleri();
  if (sonuc.kind !== "answered") {
    return <Sorun>{denemeMetni(m, sonuc)}</Sorun>;
  }
  if (sonuc.tools.length === 0) {
    return (
      <p className="mcp-p" role="status">
        {m.aracYok}
      </p>
    );
  }
  return (
    <>
      <p className="mcp-p mcp-tamam" role="status">
        <Simge ad="check" boyut={14} kalinlik={2} />
        <span>
          {m.araclar(sonuc.tools.length)}. {m.aracNotu}
        </span>
      </p>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it */}
      <ul className="mcp-araclar" aria-label={m.araclar(sonuc.tools.length)} tabIndex={0}>
        {sonuc.tools.map((arac, sira) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a server may give two tools one name
          <li key={sira}>
            <b className="mono">{arac.name}</b>
            {arac.description && <span className="mcp-aciklama">{arac.description}</span>}
          </li>
        ))}
      </ul>
      {sonuc.more && <span className="help">{m.dahasiVar}</span>}
    </>
  );
}

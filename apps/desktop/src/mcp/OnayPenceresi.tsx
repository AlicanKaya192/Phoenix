import type { McpServer } from "../protokol/uretilen/McpServer";
import { DegerSatirlari, McpPencere, Risk, UcKutusu } from "./McpPencere";
import { useMcpMetinleri } from "./metinler";

interface OnayPenceresiProps {
  sunucu: McpServer;
  sorun?: string | null;
  suruyor?: boolean;
  onOnayla: () => void;
  onKapat: () => void;
}

/** Everything the user says yes to, before a server is switched on. */
export function OnayPenceresi({
  sunucu,
  sorun = null,
  suruyor = false,
  onOnayla,
  onKapat,
}: OnayPenceresiProps) {
  const m = useMcpMetinleri();
  const adresMi = sunucu.endpoint.kind === "address";
  return (
    <McpPencere
      simge="fis"
      baslik={m.onayBasligi(sunucu.name)}
      suruyor={suruyor}
      sorun={sorun}
      onKapat={onKapat}
      dugmeler={
        <button
          type="button"
          className="btn2 pri"
          aria-disabled={suruyor || undefined}
          onClick={() => {
            if (!suruyor) {
              onOnayla();
            }
          }}
        >
          {m.onaylaVeAc}
        </button>
      }
    >
      <p className="mcp-p">{adresMi ? m.onayAdres : m.onayKomut}</p>
      <UcKutusu uc={sunucu.endpoint} />
      <DegerSatirlari
        baslik={adresMi ? m.gonderilenBasliklar : m.ortam}
        adlar={sunucu.variables.map((degisken) => degisken.name)}
      />
      <Risk>{adresMi ? m.onayRiskAdres : m.onayRiskKomut}</Risk>
    </McpPencere>
  );
}

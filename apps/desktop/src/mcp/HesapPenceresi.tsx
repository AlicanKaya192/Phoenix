import { type FormEvent, useId, useState } from "react";
import { adiBul, alanAdi, HIZMETLER, type Hizmet } from "./hizmetler";
import { McpPencere, Risk } from "./McpPencere";
import { useMcpMetinleri } from "./metinler";

interface HesapPenceresiProps {
  /** Whom the user signs in to in their browser now. */
  beklenen: string | null;
  sorun?: string | null;
  suruyor?: boolean;
  onBagla: (hizmet: Hizmet) => void;
  onYenidenAc: () => void;
  onKapat: () => void;
}

/** Which service's account is to be connected, and the wait until the user has signed in there. */
export function HesapPenceresi({
  beklenen,
  sorun = null,
  suruyor = false,
  onBagla,
  onYenidenAc,
  onKapat,
}: HesapPenceresiProps) {
  const m = useMcpMetinleri();
  const alan = useId();
  const [adres, setAdres] = useState("");
  const yazilan = adres.trim();
  const gonder = (olay: FormEvent) => {
    olay.preventDefault();
    if (yazilan !== "" && !suruyor) {
      onBagla({ ad: adiBul(yazilan), baslik: alanAdi(yazilan), adres: yazilan });
    }
  };
  if (beklenen !== null) {
    return (
      <McpPencere
        simge="fis"
        baslik={m.hesapBasligi(beklenen)}
        sorun={sorun}
        onKapat={onKapat}
        dugmeler={
          <button type="button" className="btn2" onClick={onYenidenAc}>
            {m.sayfayiAc}
          </button>
        }
      >
        <p className="mcp-p mcp-bekler" role="status">
          <i className="mcp-nokta" aria-hidden="true" />
          {m.girisBekleniyor(beklenen)}
        </p>
      </McpPencere>
    );
  }
  return (
    <McpPencere
      simge="fis"
      baslik={m.hesapBagla}
      genis
      suruyor={suruyor}
      sorun={sorun}
      onKapat={onKapat}
      dugmeler={null}
    >
      <p className="mcp-p">{m.hesapAciklama}</p>
      <ul className="mcp-hizmetler">
        {HIZMETLER.map((hizmet) => (
          <li key={hizmet.ad}>
            <button
              type="button"
              className="mcp-hizmet"
              aria-label={m.baglaAdi(hizmet.baslik)}
              aria-disabled={suruyor || undefined}
              onClick={() => suruyor || onBagla(hizmet)}
            >
              <i className="mcp-hizmet-harf" aria-hidden="true">
                {hizmet.baslik.charAt(0)}
              </i>
              <span className="mcp-hizmet-ad">
                <b className="mcp-hizmet-baslik">{hizmet.baslik}</b>
                <span className="mcp-hizmet-yer">{alanAdi(hizmet.adres)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <form className="mcp-baska" autoComplete="off" onSubmit={gonder}>
        <label htmlFor={alan} className="flbl">
          {m.baskaHizmet}
        </label>
        <input
          id={alan}
          className="inp mono"
          placeholder="https://"
          spellCheck={false}
          value={adres}
          onChange={(olay) => setAdres(olay.target.value)}
        />
        <button type="submit" className="btn2" disabled={yazilan === ""}>
          {m.bagla}
        </button>
      </form>
      <Risk>{m.hesapRiski}</Risk>
    </McpPencere>
  );
}

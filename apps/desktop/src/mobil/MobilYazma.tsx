import { type FormEvent, type ReactNode, useContext, useState } from "react";
import { soyleneniEkle } from "../dikte/soyleneniEkle";
import { DilBaglami } from "../dil/dil";
import { useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useMobilMetinleri } from "./metinler";
import { useSesleYazma } from "./useSesleYazma";

interface MobilYazmaProps {
  etiket: string;
  /** Whether it was taken; what was not stays in the box. */
  onGonder: (metin: string) => Promise<boolean>;
  /** Given while the agent works; an empty box then stops it. */
  onDurdur?: (() => void) | undefined;
  /** What stands before the text. */
  children?: ReactNode;
  /** The keyboard comes with the page. */
  hemen?: boolean;
}

/** Where the user writes: one line that grows with its text. */
export function MobilYazma({ etiket, onGonder, onDurdur, children, hemen }: MobilYazmaProps) {
  const m = useMobilMetinleri();
  const { gonder: gonderEtiketi } = useSohbetMetinleri();
  const kutu = useIlkOdak<HTMLTextAreaElement>();
  const [metin, setMetin] = useState("");
  const [gidiyor, setGidiyor] = useState(false);
  const bos = metin.trim() === "";
  const sorunlar = { not_allowed: m.mikrofonKapali, failed: m.duyulmadi };
  const dil = useContext(DilBaglami);
  const ses = useSesleYazma(dil, (soz) =>
    setMetin((once) => soyleneniEkle({ metin: once, imlec: once.length }, soz, dil).metin),
  );
  const gonder = async (olay: FormEvent) => {
    olay.preventDefault();
    if (bos || gidiyor) {
      return;
    }
    setGidiyor(true);
    if (await onGonder(metin.trim())) {
      setMetin("");
    }
    setGidiyor(false);
  };
  return (
    <form className="mbl-yazma" onSubmit={(olay) => void gonder(olay)}>
      {(ses.dinliyor || ses.sorun) && (
        <p className="mbl-dikte" role="status">
          {ses.sorun ? sorunlar[ses.sorun] : ses.parca || m.dinliyor}
        </p>
      )}
      {children}
      <textarea
        ref={hemen ? kutu : null}
        aria-label={etiket}
        placeholder={etiket}
        rows={1}
        value={metin}
        onChange={(olay) => setMetin(olay.target.value)}
      />
      {ses.basla && (
        <button
          type="button"
          className="mbl-mikrofon"
          aria-label={ses.dinliyor ? m.dinlemeyiBitir : m.sesle}
          aria-pressed={ses.dinliyor}
          onClick={ses.dinliyor ? ses.bitir : ses.basla}
        >
          <Simge ad="mic" boyut={20} />
        </button>
      )}
      {onDurdur && bos ? (
        <button
          type="button"
          className="mbl-gonder mbl-dur"
          aria-label={m.durdur}
          onClick={onDurdur}
        >
          <Simge ad="stop" boyut={16} />
        </button>
      ) : (
        <button
          type="submit"
          className="mbl-gonder"
          aria-label={gonderEtiketi}
          aria-busy={gidiyor}
          disabled={bos || gidiyor}
        >
          <Simge ad="up" boyut={20} />
        </button>
      )}
    </form>
  );
}

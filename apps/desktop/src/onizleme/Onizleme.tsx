import type { ReactNode, Ref } from "react";
import { usePanelGenisligi } from "../belge/PanelKenari";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { type Arac, CizimCubugu } from "./CizimCubugu";
import { useOnizlemeMetinleri } from "./metinler";
import { ogeYazisi, type SecilenOge } from "./oge";
import "./onizleme.css";

export interface OnizlemeProps {
  adres: string;
  onAdres: (adres: string) => void;
  onGit: () => void;
  /** Where the open page comes from; `null` before the first one. */
  sayfa: "yerel" | "dis" | null;
  /** Why nothing opened; `null` when it did. */
  sorun: string | null;
  tasarim: boolean;
  onTasarim: (acik: boolean) => void;
  arac?: Arac;
  onArac?: (arac: Arac) => void;
  /** The page's picture goes along, with what the user drew on it. */
  cizili?: boolean;
  onGeriAl?: () => void;
  onTemizle?: () => void;
  secilen: SecilenOge | null;
  istek: string;
  onIstek: (istek: string) => void;
  /** The agent of the open chat; `null` while there is none to tell. */
  ajan: AjanTuru | null;
  gonderiliyor?: boolean;
  onGonder: () => void;
  onYenile: () => void;
  onKapat: () => void;
  /** The room the page is laid over. */
  alan?: Ref<HTMLDivElement>;
  /** Only the design's sample draws a page of its own there. */
  children?: ReactNode;
}

/** The preview beside the chat (v5b.py `onizleme`). */
export function Onizleme(ozellikler: OnizlemeProps) {
  const { adres, onAdres, onGit, sayfa, sorun, tasarim, onTasarim, secilen, alan } = ozellikler;
  const { arac = "sec", cizili = false, ajan } = ozellikler;
  const m = useOnizlemeMetinleri();
  const { stil, kenar } = usePanelGenisligi("onizleme");
  return (
    <aside className="yan-panel onz" aria-label={m.onizleme} style={stil}>
      {kenar}
      <div className="onz-bas">
        <SimgeDugmesi simge="yenile" boyut={15} etiket={m.yenile} onClick={ozellikler.onYenile} />
        <form
          className="onz-adres"
          onSubmit={(olay) => {
            olay.preventDefault();
            onGit();
          }}
        >
          <Simge ad="globe" boyut={14} />
          <input
            className="mono"
            value={adres}
            aria-label={m.adres}
            placeholder="localhost:5173"
            spellCheck={false}
            autoComplete="off"
            onChange={(olay) => onAdres(olay.target.value)}
            onFocus={(olay) => olay.target.select()}
          />
          {sayfa && <span className="pill">{sayfa === "yerel" ? m.yerel : m.dis}</span>}
        </form>
        <fieldset className="seg" aria-label={m.kip} disabled={sayfa === null}>
          <button
            type="button"
            className={tasarim ? undefined : "on"}
            aria-pressed={!tasarim}
            onClick={() => onTasarim(false)}
          >
            {m.gezin}
          </button>
          <button
            type="button"
            className={tasarim ? "on" : undefined}
            aria-pressed={tasarim}
            onClick={() => onTasarim(true)}
          >
            <Simge ad="imlec" boyut={13} />
            {m.tasarim}
          </button>
        </fieldset>
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={ozellikler.onKapat} />
      </div>
      {sorun && (
        <p className="onz-sorun" role="alert">
          <Simge ad="alert" boyut={14} />
          <span>{sorun}</span>
        </p>
      )}
      <div ref={alan} className="onz-alan">
        {ozellikler.children ??
          (sayfa === null && (
            <div className="onz-bos">
              <b>{m.bosBaslik}</b>
              <span>{m.bosAciklama}</span>
            </div>
          ))}
      </div>
      {tasarim && (
        <CizimCubugu
          arac={arac}
          onArac={(yeni) => ozellikler.onArac?.(yeni)}
          resimsiz={ajan === "local"}
          cizili={cizili}
          onGeriAl={() => ozellikler.onGeriAl?.()}
          onTemizle={() => ozellikler.onTemizle?.()}
        />
      )}
      {(secilen || cizili) && <Secim {...ozellikler} />}
      <div className="onz-alt">
        <Simge ad="lock" boyut={13} />
        <span>{m.ayri}</span>
      </div>
    </aside>
  );
}

function Secim({
  secilen,
  cizili = false,
  istek,
  onIstek,
  ajan,
  gonderiliyor = false,
  onGonder,
}: OnizlemeProps) {
  const m = useOnizlemeMetinleri();
  return (
    <form
      className="onz-secim"
      onSubmit={(olay) => {
        olay.preventDefault();
        onGonder();
      }}
    >
      {secilen && (
        <>
          <span className="flbl">{m.secilen}</span>
          <div className="onz-veri">
            <span className="onz-veri-ad">{m.disMetin}</span>
            <span className="mono">{ogeYazisi(secilen)}</span>
          </div>
        </>
      )}
      <textarea
        className="inp"
        value={istek}
        aria-label={m.istek}
        placeholder={m.istek}
        rows={2}
        onChange={(olay) => onIstek(olay.target.value)}
      />
      <div className="onz-gonder">
        <span className="help">{!ajan ? m.sohbetYok : cizili ? m.resimleGider : m.nasilGider}</span>
        <button
          type="submit"
          className="btn2 pri"
          disabled={ajan === null || istek.trim() === "" || gonderiliyor}
        >
          {ajan && <AjanLogosu tur={ajan} boyut={16} halka="var(--accent)" />}
          {m.anlat(ajan ? AJAN_ADLARI[ajan].ad : null)}
        </button>
      </div>
    </form>
  );
}

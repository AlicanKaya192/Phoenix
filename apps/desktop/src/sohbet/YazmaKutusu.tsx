import type { FormEvent, KeyboardEvent, ReactNode, Ref } from "react";
import { cabaAdi, modelVeCaba } from "../ajanSecimi/cabalar";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import type { Baglam } from "../durum/sohbet";
import { useAcilirMenu } from "../ortak/acilirMenu";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Halka } from "../ortak/Halka";
import { Simge } from "../ortak/Simge";
import { kisaSayi } from "../ortak/sayi";
import { useSohbetMetinleri } from "./metinler";

interface YazmaKutusuProps {
  metin: string;
  onMetin: (metin: string) => void;
  /** Absent where nothing can be sent, such as a read-only session. */
  onGonder?: () => void;
  ipucu: string;
  baglam: Baglam | null;
  model: string;
  /** The design's agent chip, or the delivery picker while a turn runs. */
  cip: ReactNode;
  /** Replaces the usual placeholder, as while a turn runs. */
  yerTutucu?: string;
  /** Drawn above the composer: the messages waiting behind the turn. */
  ust?: ReactNode;
  /** Drawn inside the composer above the text: the files added to the message. */
  ekler?: ReactNode;
  /** Before a session starts, the model chip picks the agent and model to start. */
  ajanSecici?: AjanSecici;
  /** No agent is connected: drawn faded, with no context to show. */
  kapali?: boolean;
  /** With more than one pane: on top of the composer, which one it writes to. */
  hedef?: ReactNode;
  /** The message field, for moving the focus to it. */
  alan?: Ref<HTMLTextAreaElement>;
  /** Adds files to the session; only one without a project takes them so far. */
  onEkle?: () => void;
}

export interface AjanSecici {
  /** What the chip shows. */
  etiket: string;
  /** How hard the model works; `null` leaves it to the agent. */
  caba: string | null;
  /** The menu the chip opens; `kapat` closes it once a choice is made. */
  menu: (kapat: () => void) => ReactNode;
}

export function YazmaKutusu({
  metin,
  onMetin,
  onGonder,
  ipucu,
  baglam,
  model,
  cip,
  yerTutucu,
  ust,
  ekler,
  ajanSecici,
  kapali = false,
  hedef,
  alan,
  onEkle,
}: YazmaKutusuProps) {
  const m = useSohbetMetinleri();
  const secim = useSecimMetinleri();
  const secici = useAcilirMenu();

  const gonder = (olay?: FormEvent) => {
    olay?.preventDefault();
    if (onGonder && metin.trim() !== "") {
      onGonder();
    }
  };

  const tusaBas = (olay: KeyboardEvent<HTMLTextAreaElement>) => {
    // While a word is being composed, as in Japanese, Enter only accepts it.
    if (olay.key === "Enter" && !olay.shiftKey && !olay.nativeEvent.isComposing) {
      gonder(olay);
    }
  };

  const ayrinti = baglam
    ? `${kisaSayi(baglam.kullanilan)} / ${kisaSayi(baglam.pencere)}`
    : m.bilinmiyor;

  return (
    <div
      className={["compwrap", kapali && "kapali", hedef && "yy-hedefli"].filter(Boolean).join(" ")}
    >
      {ust}
      {ajanSecici && secici.acik && (
        <div ref={secici.menu} className="sec-yer">
          {ajanSecici.menu(secici.kapat)}
        </div>
      )}
      {hedef}
      <form className="comp" onSubmit={gonder}>
        {ekler}
        <textarea
          ref={alan}
          className="ph"
          rows={1}
          aria-label={m.mesaj}
          placeholder={yerTutucu ?? m.yerTutucu}
          value={metin}
          disabled={!onGonder}
          onChange={(olay) => onMetin(olay.target.value)}
          onKeyDown={tusaBas}
        />
        <div className="cbar">
          <SimgeDugmesi
            simge="plus"
            boyut={18}
            cesit="cerceveli"
            etiket={m.ekle}
            onClick={onEkle}
          />
          <SimgeDugmesi simge="sliders" boyut={17} cesit="cerceveli" etiket={m.secenekler} />
          {cip}
          <span className="sp" />
          {!kapali && (
            <span className="ctx" title={m.baglamBaslik(ayrinti)}>
              <Halka yuzde={baglam?.yuzde ?? 0} />
              <span className="mono">{baglam ? m.yuzde(baglam.yuzde) : m.bilinmiyor}</span>
            </span>
          )}
          {ajanSecici ? (
            <button
              ref={secici.dugme}
              type="button"
              className="model secici"
              aria-label={`${secim.menu}: ${modelVeCaba(secim, ajanSecici.etiket, ajanSecici.caba)}`}
              aria-haspopup="dialog"
              aria-expanded={secici.acik}
              onClick={secici.degistir}
            >
              <span>{ajanSecici.etiket}</span>
              {ajanSecici.caba && (
                <span className="secici-caba">· {cabaAdi(secim, ajanSecici.caba)}</span>
              )}
              <Simge ad="chev" boyut={14} />
            </button>
          ) : (
            <button type="button" className="model">
              {model}
              <Simge ad="chev" boyut={14} />
            </button>
          )}
          <button type="submit" className="send" aria-label={m.gonder} disabled={!onGonder}>
            <Simge ad="up" boyut={18} kalinlik={2.2} />
          </button>
        </div>
      </form>
      <div className="hint">{ipucu}</div>
    </div>
  );
}

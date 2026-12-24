import type { FormEvent, KeyboardEvent, ReactNode, Ref } from "react";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { BaglamPenceresi, type EsikSecimi } from "../baglam/BaglamPenceresi";
import type { Baglam } from "../baglam/dokum";
import { useBaglamMetinleri } from "../baglam/metinler";
import { useAcilirMenu } from "../ortak/acilirMenu";
import type { AjanTuru } from "../ortak/ajanlar";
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
  /** The open chat's agent and what can be done about its context; absent for a new chat. */
  baglamIsleri?: BaglamIsleri;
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
  /** Beside the button that adds files: the one that adds a picture of a window. */
  resimEkle?: ReactNode;
  /** Adds files to the session; only one without a project takes them so far. */
  onEkle?: () => void;
}

export interface BaglamIsleri {
  ajan: AjanTuru;
  /** It is open from the start, as on the design's page. */
  acikBaslar?: boolean;
  /** The window is opened: the agent is asked how full its context is now. */
  onBak?: () => void;
  onSikistir?: () => void;
  esik?: EsikSecimi;
}

export interface AjanSecici {
  /** What the chip shows. */
  etiket: string;
  /** How hard the model works, by its name; `null` leaves it to the agent. */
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
  baglamIsleri,
  model,
  cip,
  yerTutucu,
  ust,
  ekler,
  ajanSecici,
  kapali = false,
  hedef,
  alan,
  resimEkle,
  onEkle,
}: YazmaKutusuProps) {
  const m = useSohbetMetinleri();
  const secim = useSecimMetinleri();
  const b = useBaglamMetinleri();
  const secici = useAcilirMenu();
  const pencere = useAcilirMenu(baglamIsleri?.acikBaslar);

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
    : b.olculmedi;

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
      {pencere.acik && (
        <div ref={pencere.menu} className="sec-yer">
          <BaglamPenceresi
            baglam={baglam}
            ajan={baglamIsleri?.ajan ?? "claude"}
            yeniSohbet={!baglamIsleri}
            esik={baglamIsleri?.esik}
            onSikistir={
              baglamIsleri?.onSikistir &&
              (() => {
                pencere.kapat();
                baglamIsleri.onSikistir?.();
              })
            }
          />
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
          {resimEkle}
          <SimgeDugmesi simge="sliders" boyut={17} cesit="cerceveli" etiket={m.secenekler} />
          {cip}
          <span className="sp" />
          {!kapali && (
            <button
              ref={pencere.dugme}
              type="button"
              className="ctx"
              title={m.baglamBaslik(ayrinti)}
              aria-label={m.baglamBaslik(ayrinti)}
              aria-haspopup="dialog"
              aria-expanded={pencere.acik}
              onClick={() => {
                if (!pencere.acik) {
                  baglamIsleri?.onBak?.();
                }
                pencere.degistir();
              }}
            >
              <Halka yuzde={baglam?.yuzde ?? 0} />
              {baglam && <span className="mono">{m.yuzde(baglam.yuzde)}</span>}
            </button>
          )}
          {ajanSecici ? (
            <button
              ref={secici.dugme}
              type="button"
              className="model secici"
              aria-label={`${secim.menu}: ${[ajanSecici.etiket, ajanSecici.caba].filter(Boolean).join(" · ")}`}
              aria-haspopup="dialog"
              aria-expanded={secici.acik}
              onClick={secici.degistir}
            >
              <span>{ajanSecici.etiket}</span>
              {ajanSecici.caba && <span className="secici-caba">· {ajanSecici.caba}</span>}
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

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { AjanSecici } from "../sohbet/YazmaKutusu";
import type { BelgeSecimi } from "./bloklar";
import { useBelgeMetinleri } from "./metinler";
import "./belge.css";

interface YorumKutusuProps {
  ajan: AjanTuru;
  /** What the comment is about; it is said here too, as the page may have changed since. */
  secim: BelgeSecimi;
  yorum: string;
  onYorum: (yorum: string) => void;
  /** Rejects when the comment did not reach the agent. */
  onGonder: () => Promise<void>;
  onVazgec: () => void;
  /** The model of the chat and the menu that changes it. */
  secici?: AjanSecici;
  /** A turn runs: another model has its say from the next one on. */
  calisiyor?: boolean;
  /** What changes the picked part by hand. */
  bicimler?: ReactNode;
}

/** Where the user says what to change about the picked part of a document. */
export function YorumKutusu({
  ajan,
  secim,
  yorum,
  onYorum,
  onGonder,
  onVazgec,
  secici,
  calisiyor = false,
  bicimler,
}: YorumKutusuProps) {
  const m = useBelgeMetinleri();
  const modelMetni = useSecimMetinleri();
  const menu = useAcilirMenu();
  const kutu = useRef<HTMLFormElement>(null);
  const alan = useRef<HTMLTextAreaElement>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [gitmedi, setGitmedi] = useState(false);
  const bos = yorum.trim() === "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: each pick, of the same part too, is written about next
  useEffect(() => {
    alan.current?.focus({ preventScroll: true });
    kutu.current?.scrollIntoView?.({ block: "nearest" });
  }, [secim]);
  const { acik: menuAcik, menu: menuYeri } = menu;
  useEffect(() => {
    if (menuAcik) {
      menuYeri.current?.firstElementChild?.scrollIntoView?.({ block: "nearest" });
    }
  }, [menuAcik, menuYeri]);

  const gonder = async () => {
    if (bos || gonderiliyor) {
      return;
    }
    setGonderiliyor(true);
    setGitmedi(false);
    try {
      await onGonder();
    } catch (hata) {
      console.error("phoenix: the comment on the document was not sent", hata);
      setGitmedi(true);
    }
    setGonderiliyor(false);
  };
  const tus = (olay: KeyboardEvent) => {
    // The menu closes first; it hears of the key by itself.
    if (olay.key === "Escape" && !menu.acik) {
      onVazgec();
    }
  };
  const yaziTusu = (olay: KeyboardEvent) => {
    // While a word is being composed, as in Japanese, Enter only accepts it.
    if (olay.key === "Enter" && !olay.shiftKey && !olay.nativeEvent.isComposing) {
      olay.preventDefault();
      void gonder();
    }
  };

  return (
    <form
      ref={kutu}
      className="belge-yorum"
      aria-label={m.yorum}
      onKeyDown={tus}
      onSubmit={(olay) => {
        olay.preventDefault();
        void gonder();
      }}
    >
      {bicimler}
      <blockquote className="belge-secilen">{secim.metin}</blockquote>
      <textarea
        ref={alan}
        rows={2}
        value={yorum}
        aria-label={m.yorum}
        placeholder={m.yerTutucu}
        onChange={(olay) => onYorum(olay.target.value)}
        onKeyDown={yaziTusu}
      />
      {gitmedi && (
        <p className="belge-gitmedi" role="alert">
          <Simge ad="alert" boyut={14} />
          {m.gitmedi}
        </p>
      )}
      {calisiyor && secici && <p className="belge-not">{m.modelSonra}</p>}
      <div className="belge-alt">
        {secici && (
          <button
            ref={menu.dugme}
            type="button"
            className="model secici"
            aria-label={`${modelMetni.menu}: ${[secici.etiket, secici.caba].filter(Boolean).join(" · ")}`}
            aria-haspopup="dialog"
            aria-expanded={menu.acik}
            onClick={menu.degistir}
          >
            <span>{secici.etiket}</span>
            {secici.caba && <span className="secici-caba">· {secici.caba}</span>}
            <Simge ad="chev" boyut={14} />
          </button>
        )}
        <span className="sp" />
        <button
          type="button"
          className="ibtn"
          aria-label={m.vazgec}
          title={m.vazgec}
          onClick={onVazgec}
        >
          <Simge ad="x" boyut={15} />
        </button>
        <button
          type="submit"
          className="send"
          aria-label={m.gonder(AJAN_ADLARI[ajan].ad)}
          title={m.gonder(AJAN_ADLARI[ajan].ad)}
          disabled={bos || gonderiliyor}
        >
          <Simge ad="up" boyut={16} kalinlik={2.2} />
        </button>
      </div>
      {secici && menu.acik && (
        <div ref={menu.menu} className="sec-yer">
          {secici.menu(menu.kapat)}
        </div>
      )}
    </form>
  );
}

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { usePanelGenisligi } from "../belge/PanelKenari";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { type Kol, type KolHali, surenKolMu } from "./kollar";
import { useKolMetinleri } from "./metinler";
import { KolRozeti } from "./parcalar";

interface KolPaneliProps {
  /** Every thread of the chat, and what each does. */
  kollar: readonly { kol: Kol; hal: KolHali }[];
  /** The one that is shown. */
  secili: string;
  onSec: (kimlik: string) => void;
  onKapat: () => void;
  onDurdur: () => void;
  /** Rejects when the message did not arrive. */
  onGonder: (metin: string) => Promise<void>;
  /** The shown thread's conversation. */
  children: ReactNode;
}

/** How near its end the conversation still counts as read to the end. */
const SONA_YAKIN = 80;

/** A thread beside its chat: what was said and done in it, and where to write to it. */
export function KolPaneli({
  kollar,
  secili,
  onSec,
  onKapat,
  onDurdur,
  onGonder,
  children,
}: KolPaneliProps) {
  const m = useKolMetinleri();
  const { stil, kenar } = usePanelGenisligi("kol");
  const govde = useRef<HTMLDivElement>(null);
  const sonda = useRef(true);
  const gosterilen = kollar.find(({ kol }) => kol.kimlik === secili);

  // The newest stays in sight unless the user reads further up.
  useEffect(() => {
    if (govde.current && sonda.current) {
      govde.current.scrollTop = govde.current.scrollHeight;
    }
  });

  if (!gosterilen) {
    return null;
  }
  const { kol, hal } = gosterilen;
  return (
    <aside className="yan-panel kol-panel" aria-label={m.panel(kol.baslik)} style={stil}>
      {kenar}
      <div className="kol-bas">
        <Simge ad="branch" boyut={15} renk="var(--muted)" />
        <b title={kol.baslik}>{kol.baslik}</b>
        <KolRozeti hal={hal} />
        <span className="sp" />
        {surenKolMu(hal) && (
          <SimgeDugmesi simge="stop" boyut={15} etiket={m.durdur} onClick={onDurdur} />
        )}
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={onKapat} />
      </div>
      {kollar.length > 1 && (
        <nav className="kol-liste" aria-label={m.hepsi}>
          {kollar.map(({ kol: oteki, hal: otekininHali }) => (
            <button
              key={oteki.kimlik}
              type="button"
              className="kol-cip"
              aria-current={oteki.kimlik === secili ? "true" : undefined}
              onClick={() => onSec(oteki.kimlik)}
            >
              <span className="kol-ad" title={oteki.baslik}>
                {oteki.baslik}
              </span>
              <KolRozeti hal={otekininHali} />
            </button>
          ))}
        </nav>
      )}
      <div
        ref={govde}
        className="kol-govde"
        onScroll={({ currentTarget: { scrollTop, scrollHeight, clientHeight } }) => {
          sonda.current = scrollHeight - scrollTop - clientHeight < SONA_YAKIN;
        }}
      >
        {children}
      </div>
      <KolKutusu key={secili} onGonder={onGonder} />
    </aside>
  );
}

function KolKutusu({ onGonder }: { onGonder: (metin: string) => Promise<void> }) {
  const m = useKolMetinleri();
  const [metin, setMetin] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [gitmedi, setGitmedi] = useState(false);
  const bos = metin.trim() === "";

  const gonder = async () => {
    if (bos || gonderiliyor) {
      return;
    }
    setGonderiliyor(true);
    setGitmedi(false);
    try {
      await onGonder(metin.trim());
      setMetin("");
    } catch (hata) {
      console.error("phoenix: the message did not reach the thread", hata);
      setGitmedi(true);
    }
    setGonderiliyor(false);
  };
  const tus = (olay: KeyboardEvent) => {
    // While a word is being composed, as in Japanese, Enter only accepts it.
    if (olay.key === "Enter" && !olay.shiftKey && !olay.nativeEvent.isComposing) {
      olay.preventDefault();
      void gonder();
    }
  };
  return (
    <form
      className="kol-kutu"
      onSubmit={(olay) => {
        olay.preventDefault();
        void gonder();
      }}
    >
      {gitmedi && (
        <p className="kol-gitmedi" role="alert">
          <Simge ad="alert" boyut={14} />
          {m.gitmedi}
        </p>
      )}
      <textarea
        rows={2}
        value={metin}
        aria-label={m.yaz}
        placeholder={m.yaz}
        onChange={(olay) => setMetin(olay.target.value)}
        onKeyDown={tus}
      />
      <button
        type="submit"
        className="send"
        aria-label={m.gonder}
        title={m.gonder}
        disabled={bos || gonderiliyor}
      >
        <Simge ad="up" boyut={16} kalinlik={2.2} />
      </button>
    </form>
  );
}

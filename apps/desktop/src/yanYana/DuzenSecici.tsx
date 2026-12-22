import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { DUZENLER, type DuzenSayisi } from "./duzen";
import { useYanYanaMetinleri } from "./metinler";
import "./yanYana.css";

const DUZEN_SIMGESI: Record<DuzenSayisi, SimgeAdi> = {
  1: "bolme1",
  2: "bolme2",
  4: "bolme4",
  6: "bolme6",
};

interface DuzenSeciciProps {
  /** How many panes there are; between two layouts after one was closed. */
  bolmeSayisi: number;
  onSec: (sayi: DuzenSayisi) => void;
}

/** How many panes stand side by side; in the chat's header (v6e.py `duzen`). */
export function DuzenSecici({ bolmeSayisi, onSec }: DuzenSeciciProps) {
  const m = useYanYanaMetinleri();
  return (
    <fieldset className="seg yy-duzen" aria-label={m.duzen}>
      {DUZENLER.map((sayi) => (
        <button
          key={sayi}
          type="button"
          className={sayi === bolmeSayisi ? "on" : undefined}
          aria-label={m.bolmeSayisi(sayi)}
          title={m.bolmeSayisi(sayi)}
          aria-pressed={sayi === bolmeSayisi}
          onClick={() => onSec(sayi)}
        >
          <Simge ad={DUZEN_SIMGESI[sayi]} boyut={16} />
        </button>
      ))}
    </fieldset>
  );
}

const OGE = "[role=menuitemradio]";

/** The same choice in a header with no room for four buttons. */
export function DuzenMenusu({ bolmeSayisi, onSec }: DuzenSeciciProps) {
  const m = useYanYanaMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const simge = DUZENLER.find((sayi) => sayi >= bolmeSayisi) ?? 6;
  return (
    <span className="yy-duzen-menusu">
      <button
        ref={dugme}
        type="button"
        className="btn2 yy-kucuk"
        aria-label={`${m.duzen}: ${m.bolmeSayisi(bolmeSayisi)}`}
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={degistir}
      >
        <Simge ad={DUZEN_SIMGESI[simge]} boyut={15} />
        {m.bolmeSayisi(bolmeSayisi)}
        <Simge ad="chev" boyut={13} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu yy-duzen-liste"
          role="menu"
          aria-label={m.duzen}
          onKeyDown={(olay) => oklarlaGez(olay, OGE)}
        >
          {DUZENLER.map((sayi) => (
            <button
              key={sayi}
              type="button"
              role="menuitemradio"
              aria-checked={sayi === bolmeSayisi}
              className="acilir-oge"
              onClick={() => {
                kapat();
                onSec(sayi);
              }}
            >
              <Simge ad={DUZEN_SIMGESI[sayi]} boyut={15} />
              <span>{m.bolmeSayisi(sayi)}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
